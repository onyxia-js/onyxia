import type { ActionInfo } from '../commands/types.js'
import { isCubicBezier } from '../controls/easing-value.js'
import { isXYAxis, isXYPoint } from '../controls/xy-value.js'
import type { TweakEntry, TweakValue } from '../tweaks/index.js'
import type { StyleCall } from './style-calls.js'

export const maxFrameSize = 256 * 1024

export type Command =
  | { type: 'action.run'; id: string; input: Record<string, unknown> }
  | { type: 'tweak.set'; id: string; value: TweakValue }
  | { type: 'tweak.revert'; id: string }
  | { type: 'inspect.start' | 'inspect.cancel' | 'inspect.clear' }

export type InspectValue =
  | null
  | boolean
  | number
  | string
  | InspectValue[]
  | { [key: string]: InspectValue }

export type InspectedElement = {
  id: number
  name: string
  selector: string
  classes: string[]
  tweakIds: string[]
  props?: Record<string, InspectValue>
  styles: Record<string, string>
}

export type Inspection = {
  picking: boolean
  element?: InspectedElement
}

export type Snapshot = {
  actions: ActionInfo[]
  tweaks: readonly TweakEntry[]
  styles?: StyleCall[]
  inspection?: Inspection
}

export type Outcome =
  | { ok: true; result?: Record<string, unknown> }
  | { ok: false; message: string }

export type DiscoveryRecord = {
  v: 1
  instanceId: string
  project: string
  endpoint: string
  panelGrant: string
}

export const maxLogLine = 2000
export const maxSessionLogs = 200

export type LogEntry = {
  at: string
  level: 'info' | 'warn' | 'error'
  line: string
}

export type LogRecord = LogEntry & { id: number }

export function isLogEntry(value: unknown): value is LogEntry {
  return (
    isRecord(value) &&
    typeof value.at === 'string' &&
    value.at.length <= 32 &&
    (value.level === 'info' ||
      value.level === 'warn' ||
      value.level === 'error') &&
    typeof value.line === 'string' &&
    value.line.length <= maxLogLine
  )
}

export type Session = {
  id: string
  label: string
  snapshot: Snapshot
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function parseFrame(text: unknown) {
  if (typeof text !== 'string' || text.length > maxFrameSize) {
    return
  }

  try {
    const value: unknown = JSON.parse(text)

    if (isRecord(value) && value.v === 1 && typeof value.type === 'string') {
      return value
    }
  } catch {}
}

export function encodeFrame(type: string, fields: object = {}) {
  const text = JSON.stringify({ ...fields, v: 1, type })

  if (text.length > maxFrameSize) {
    throw new Error('DevTools frame is too large.')
  }

  return text
}

export function isId(value: unknown): value is string {
  return typeof value === 'string' && /^[\w:./-]{1,256}$/.test(value)
}

export function isGrant(value: unknown): value is string {
  return typeof value === 'string' && /^[\da-f]{64}$/.test(value)
}

export function isLoopbackSocket(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    /^ws:\/\/127\.0\.0\.1:[1-9]\d{0,4}$/.test(value) &&
    Number(value.slice(value.lastIndexOf(':') + 1)) <= 65535
  )
}

function isScalarTweakValue(
  value: unknown,
): value is number | string | boolean {
  return (
    typeof value === 'string' ||
    typeof value === 'boolean' ||
    (typeof value === 'number' && Number.isFinite(value))
  )
}

export function isTweakValue(value: unknown): value is TweakValue {
  return isScalarTweakValue(value) || isXYPoint(value) || isCubicBezier(value)
}

export function parseCommand(value: unknown): Command | undefined {
  if (
    isRecord(value) &&
    (value.type === 'inspect.start' ||
      value.type === 'inspect.cancel' ||
      value.type === 'inspect.clear')
  ) {
    return { type: value.type }
  }

  if (
    !isRecord(value) ||
    typeof value.id !== 'string' ||
    value.id.length === 0 ||
    value.id.length > 4096
  ) {
    return
  }

  const { id } = value

  switch (value.type) {
    case 'action.run':
      if (isRecord(value.input)) {
        return { type: value.type, id, input: value.input }
      }

      break
    case 'tweak.set':
      if (isTweakValue(value.value)) {
        return { type: value.type, id, value: value.value }
      }

      break
    case 'tweak.revert':
      return { type: value.type, id }
  }
}

function isInspectValue(value: unknown, depth: number): value is InspectValue {
  if (value === null || isScalarTweakValue(value)) {
    return true
  }

  return (
    depth > 0 &&
    (Array.isArray(value) || isRecord(value)) &&
    Object.values(value).every((child) => isInspectValue(child, depth - 1))
  )
}

function isTweakEntry(value: unknown): value is TweakEntry {
  if (
    !isRecord(value) ||
    typeof value.id !== 'string' ||
    typeof value.name !== 'string' ||
    !isRecord(value.input)
  ) {
    return false
  }

  const { input, override, value: baseline } = value

  if (input.type === 'easing') {
    return (
      isCubicBezier(baseline) && (override === null || isCubicBezier(override))
    )
  }

  if (input.type === 'xy') {
    return (
      isXYAxis(input.xAxis) &&
      isXYAxis(input.yAxis) &&
      isXYPoint(baseline) &&
      (override === null || isXYPoint(override))
    )
  }

  return (
    ['number', 'string', 'boolean', 'color', 'select'].includes(
      String(input.type),
    ) &&
    (input.type !== 'select' ||
      (Array.isArray(input.options) &&
        input.options.every(
          (option: unknown) =>
            typeof option === 'string' || typeof option === 'number',
        ))) &&
    isScalarTweakValue(baseline) &&
    (override === null || isScalarTweakValue(override))
  )
}

function isInspection(value: unknown): value is Inspection {
  if (!isRecord(value) || typeof value.picking !== 'boolean') {
    return false
  }

  const element = value.element
  const isStrings = (items: unknown) =>
    Array.isArray(items) && items.every((item) => typeof item === 'string')

  return (
    element === undefined ||
    (isRecord(element) &&
      Number.isSafeInteger(element.id) &&
      typeof element.name === 'string' &&
      typeof element.selector === 'string' &&
      isStrings(element.classes) &&
      isStrings(element.tweakIds) &&
      (element.props === undefined ||
        (isRecord(element.props) && isInspectValue(element.props, 6))) &&
      isRecord(element.styles) &&
      Object.values(element.styles).every((style) => typeof style === 'string'))
  )
}

export function isSnapshot(value: unknown): value is Snapshot {
  return (
    isRecord(value) &&
    (value.inspection === undefined || isInspection(value.inspection)) &&
    (value.styles === undefined ||
      (Array.isArray(value.styles) &&
        value.styles.every(
          (style) =>
            isRecord(style) &&
            typeof style.location === 'string' &&
            typeof style.source === 'string' &&
            typeof style.className === 'string',
        ))) &&
    Array.isArray(value.actions) &&
    value.actions.every(
      (action) =>
        isRecord(action) &&
        isId(action.id) &&
        typeof action.title === 'string' &&
        typeof action.description === 'string' &&
        isRecord(action.effects) &&
        typeof action.effects.summary === 'string' &&
        isRecord(action.availability) &&
        typeof action.availability.ready === 'boolean' &&
        (action.availability.reason === undefined ||
          typeof action.availability.reason === 'string') &&
        (action.input === undefined || isRecord(action.input)),
    ) &&
    Array.isArray(value.tweaks) &&
    value.tweaks.every(isTweakEntry)
  )
}

export function isOutcome(value: unknown): value is Outcome {
  if (!isRecord(value)) {
    return false
  }

  return (
    (value.ok === true &&
      (value.result === undefined || isRecord(value.result))) ||
    (value.ok === false && typeof value.message === 'string')
  )
}

export function isDiscoveryRecord(value: unknown): value is DiscoveryRecord {
  return (
    isRecord(value) &&
    value.v === 1 &&
    isId(value.instanceId) &&
    typeof value.project === 'string' &&
    isLoopbackSocket(value.endpoint) &&
    isGrant(value.panelGrant)
  )
}

export function isSession(value: unknown): value is Session {
  return (
    isRecord(value) &&
    isId(value.id) &&
    typeof value.label === 'string' &&
    isSnapshot(value.snapshot)
  )
}
