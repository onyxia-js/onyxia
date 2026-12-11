import type {
  Backend,
  NativeMenuItem,
  NativeTrayEvent,
  NativeTrayOptions,
} from 'onyxia/tray/backend.js'

import type {
  AppResidency,
  Tray,
  TrayActionItem,
  TrayAvailability,
  TrayCheckboxItem,
  TrayIcon,
  TrayMenuItem,
  TrayOptions,
  TrayPlatformIcons,
  TrayRadioGroupItem,
  TrayRadioOption,
  TrayUpdate,
} from 'onyxia/tray/types.js'

import { TrayError } from 'onyxia/tray/types.js'

type MenuCallback =
  | { type: 'action'; item: TrayActionItem }
  | { type: 'checkbox'; item: TrayCheckboxItem }
  | { type: 'radio'; item: TrayRadioGroupItem; option: TrayRadioOption }

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function fail(
  code: ConstructorParameters<typeof TrayError>[0],
  message: string,
): never {
  throw new TrayError(code, message)
}

function resolveIcon(icon: TrayIcon | TrayOptions['icon']): TrayIcon {
  if (!isRecord(icon)) {
    fail('invalid-icon', 'Tray icon configuration must be an object.')
  }

  const resolved =
    'type' in icon ? (icon as TrayIcon) : (icon as TrayPlatformIcons).macos

  if (!resolved) {
    fail(
      'invalid-icon',
      'The macOS tray requires an icon or a macos icon override.',
    )
  }

  if (
    resolved.type === 'file' &&
    (!resolved.path.startsWith('/') || !resolved.path.trim())
  ) {
    fail('invalid-icon', 'Tray icon file paths must be absolute and non-empty.')
  }

  if (resolved.type === 'named' && !resolved.name.trim()) {
    fail(
      'invalid-icon',
      'Named tray icons need a non-empty platform icon name.',
    )
  }

  return resolved
}

function validateMenu(menu: readonly TrayMenuItem[], path = 'menu') {
  const siblingKeys = new Set<string>()

  for (const [index, row] of menu.entries()) {
    if (!isRecord(row) || typeof row.key !== 'string' || row.key.length === 0) {
      fail('invalid-menu', `${path}[${index}] must have a non-empty key.`)
    }

    if (
      ![
        'action',
        'checkbox',
        'radio-group',
        'submenu',
        'section',
        'separator',
      ].includes(String(row.type))
    ) {
      fail('invalid-menu', `${path}[${index}] has an unknown menu row type.`)
    }

    if (siblingKeys.has(row.key)) {
      fail(
        'invalid-menu',
        `${path} contains duplicate sibling key ${JSON.stringify(row.key)}.`,
      )
    }

    siblingKeys.add(row.key)
    if (
      row.type !== 'separator' &&
      row.type !== 'radio-group' &&
      (typeof row.label !== 'string' || row.label.length === 0)
    ) {
      fail('invalid-menu', `${path}[${index}] requires a non-empty label.`)
    }

    if (row.type === 'radio-group') {
      if (!Array.isArray(row.items)) {
        fail('invalid-menu', `${path}[${index}].items must be an array.`)
      }

      const options = new Set<string>()

      for (const option of row.items) {
        if (
          !option ||
          typeof option.key !== 'string' ||
          option.key.length === 0 ||
          typeof option.label !== 'string' ||
          option.label.length === 0 ||
          options.has(option.key)
        ) {
          fail(
            'invalid-menu',
            `${path}[${index}] has an empty or duplicate radio option key.`,
          )
        }

        if (
          option.isDisabled !== undefined &&
          typeof option.isDisabled !== 'boolean'
        ) {
          fail(
            'invalid-menu',
            `${path}[${index}] option ${option.key} has invalid isDisabled.`,
          )
        }

        if (option.value !== undefined && typeof option.value !== 'string') {
          fail(
            'invalid-menu',
            `${path}[${index}] option ${option.key} has invalid value.`,
          )
        }

        options.add(option.key)
      }
    }

    if (row.type === 'section' || row.type === 'submenu') {
      if (!Array.isArray(row.items)) {
        fail('invalid-menu', `${path}[${index}].items must be an array.`)
      }

      validateMenu(row.items, `${path}[${index}].items`)
    }

    if (row.isDisabled !== undefined && typeof row.isDisabled !== 'boolean') {
      fail('invalid-menu', `${path}[${index}] has invalid isDisabled.`)
    }

    if (row.type === 'checkbox' && typeof row.value !== 'boolean') {
      fail(
        'invalid-menu',
        `${path}[${index}] requires a boolean checkbox value.`,
      )
    }

    if (
      row.type === 'radio-group' &&
      row.value !== undefined &&
      typeof row.value !== 'string'
    ) {
      fail('invalid-menu', `${path}[${index}] has invalid radio-group value.`)
    }

    if (
      row.type === 'action' &&
      row.onSelect !== undefined &&
      typeof row.onSelect !== 'function'
    ) {
      fail('invalid-menu', `${path}[${index}] onSelect must be a function.`)
    }

    if (
      (row.type === 'checkbox' || row.type === 'radio-group') &&
      row.onValueChange !== undefined &&
      typeof row.onValueChange !== 'function'
    ) {
      fail(
        'invalid-menu',
        `${path}[${index}] onValueChange must be a function.`,
      )
    }
  }
}

function serializeMenu(
  menu: readonly TrayMenuItem[] | undefined,
  callbacks: Map<string, MenuCallback>,
) {
  const walk = (items: readonly TrayMenuItem[]): NativeMenuItem[] =>
    items.map((item) => {
      if (item.type === 'action') {
        const token = String(callbackToken++)

        callbacks.set(token, { type: 'action', item })
        return {
          type: item.type,
          key: item.key,
          label: item.label,
          isDisabled: 'isDisabled' in item ? item.isDisabled : undefined,
          token,
        }
      }

      if (item.type === 'checkbox') {
        const token = String(callbackToken++)

        callbacks.set(token, { type: 'checkbox', item })
        return {
          type: item.type,
          key: item.key,
          label: item.label,
          value: item.value,
          isDisabled: 'isDisabled' in item ? item.isDisabled : undefined,
          token,
        }
      }

      if (item.type === 'radio-group') {
        return {
          type: item.type,
          key: item.key,
          label: item.label,
          value: item.value,
          isDisabled: 'isDisabled' in item ? item.isDisabled : undefined,
          items: item.items.map((option) => {
            const token = String(callbackToken++)

            callbacks.set(token, { type: 'radio', item, option })
            return {
              type: 'action',
              key: option.key,
              label: option.label,
              value: option.value ?? option.key,
              isDisabled: option.isDisabled || item.isDisabled,
              token,
            }
          }),
        }
      }

      if (item.type === 'submenu' || item.type === 'section') {
        return {
          type: item.type,
          key: item.key,
          label: item.label,
          isDisabled: 'isDisabled' in item ? item.isDisabled : undefined,
          items: walk(item.items),
        }
      }

      return { type: 'separator', key: item.key }
    })

  return menu ? walk(menu) : undefined
}

function asNativeOptions(
  state: TrayOptions,
  callbacks: Map<string, MenuCallback>,
): NativeTrayOptions {
  const icon = resolveIcon(state.icon)

  return {
    id: state.id,
    icon,
    title: state.title,
    tooltip: state.tooltip,
    menu: state.menu ? serializeMenu(state.menu, callbacks) : null,
    onActivate: Boolean(state.onActivate),
  }
}

class TrayHandle implements Tray {
  readonly id: string
  private state: TrayOptions
  private callbacks: Map<string, MenuCallback>
  private activation?: () => void
  private destroyed = false
  private destroyRequested = false
  private destroyPromise?: Promise<void>
  private operationQueue: Promise<void> = Promise.resolve()
  private readonly backend: Backend
  private readonly onDestroy: () => void

  constructor(
    options: TrayOptions,
    callbacks: Map<string, MenuCallback>,
    backend: Backend,
    onDestroy: () => void,
  ) {
    this.id = options.id
    this.state = options
    this.activation = options.onActivate
    this.callbacks = callbacks
    this.backend = backend
    this.onDestroy = onDestroy
  }

  get isDestroyed() {
    return this.destroyed
  }

  update(changes: TrayUpdate) {
    if (this.destroyRequested) {
      return Promise.reject(
        new TrayError(
          'destroyed',
          `Tray ${JSON.stringify(this.id)} has been destroyed.`,
        ),
      )
    }

    return this.enqueue(async () => {
      this.assertLive()

      if (!isRecord(changes)) {
        fail('invalid-options', 'Tray update must be an object.')
      }

      const update = changes as TrayUpdate

      if (
        (update.title !== undefined &&
          update.title !== null &&
          typeof update.title !== 'string') ||
        (update.tooltip !== undefined &&
          update.tooltip !== null &&
          typeof update.tooltip !== 'string')
      ) {
        fail(
          'invalid-options',
          'Tray title and tooltip updates must be strings or null.',
        )
      }

      if (
        update.onActivate !== undefined &&
        update.onActivate !== null &&
        typeof update.onActivate !== 'function'
      ) {
        fail(
          'invalid-options',
          'Tray onActivate update must be a function or null.',
        )
      }

      if (update.icon !== undefined) {
        resolveIcon(update.icon)
      }

      const next: TrayOptions = { ...this.state }

      if (update.icon !== undefined) {
        next.icon = update.icon
      }

      if (update.tooltip !== undefined) {
        next.tooltip = update.tooltip ?? undefined
      }

      if (update.title !== undefined) {
        next.title = update.title ?? undefined
      }

      if (update.menu !== undefined) {
        next.menu = update.menu ?? undefined
      }

      if (update.onActivate !== undefined) {
        next.onActivate = update.onActivate ?? undefined
      }

      if (next.menu !== undefined) {
        if (!Array.isArray(next.menu)) {
          fail('invalid-menu', 'Tray menu must be an array or null.')
        }

        validateMenu(next.menu)
      }

      const nextCallbacks = new Map<string, MenuCallback>()
      const payload = asNativeOptions(next, nextCallbacks)
      const previousCallbacks = this.callbacks

      this.callbacks = new Map([...previousCallbacks, ...nextCallbacks])

      try {
        await this.backend.update(this.id, payload)
        this.state = next
        if (!this.destroyed) {
          this.callbacks = nextCallbacks
          this.activation = next.onActivate
        }
      } catch (error) {
        this.callbacks = previousCallbacks
        throw normalizeError(error, 'registration-failed')
      }
    })
  }

  destroy() {
    if (this.destroyPromise) {
      return this.destroyPromise
    }

    this.destroyRequested = true
    this.destroyPromise = this.enqueue(async () => {
      this.destroyed = true
      this.callbacks.clear()
      this.activation = undefined

      try {
        await this.backend.destroy(this.id)
      } catch (error) {
        throw normalizeError(error, 'registration-failed')
      } finally {
        this.onDestroy()
      }
    })

    return this.destroyPromise
  }

  dispatch(event: NativeTrayEvent) {
    if (this.destroyed) {
      return
    }

    if (event.type === 'activate') {
      this.activation?.()
      return
    }

    const callback = this.callbacks.get(event.token)

    if (!callback) {
      return
    }

    if (event.type === 'action' && callback.type === 'action') {
      callback.item.onSelect?.()
    }

    if (event.type === 'checkbox' && callback.type === 'checkbox') {
      callback.item.onValueChange?.(event.value)
    }

    if (event.type === 'radio' && callback.type === 'radio') {
      callback.item.onValueChange?.(event.value)
    }
  }

  private assertLive() {
    if (this.destroyed) {
      fail('destroyed', `Tray ${JSON.stringify(this.id)} has been destroyed.`)
    }
  }

  private enqueue<T>(operation: () => Promise<T>): Promise<T> {
    const result = this.operationQueue.then(operation)

    this.operationQueue = result.then(
      () => undefined,
      () => undefined,
    )

    return result
  }
}

function normalizeError(
  error: unknown,
  fallback: ConstructorParameters<typeof TrayError>[0],
): TrayError {
  if (error instanceof TrayError) {
    return error
  }

  return new TrayError(
    fallback,
    error instanceof Error ? error.message : String(error),
  )
}

let callbackToken = 0

export function createTrayRuntime(backend: Backend) {
  const trays = new Map<string, TrayHandle>()
  let residencySequence = 0

  backend.subscribe((event) => trays.get(event.id)?.dispatch(event))

  async function getTrayAvailability(): Promise<TrayAvailability> {
    return backend.availability()
  }

  async function createTray(options: TrayOptions): Promise<Tray> {
    if (!options || typeof options.id !== 'string' || !options.id.trim()) {
      fail('invalid-options', 'Tray id must be a non-empty string.')
    }

    if (options.title !== undefined && typeof options.title !== 'string') {
      fail('invalid-options', 'Tray title must be a string.')
    }

    if (options.tooltip !== undefined && typeof options.tooltip !== 'string') {
      fail('invalid-options', 'Tray tooltip must be a string.')
    }

    if (
      options.onActivate !== undefined &&
      typeof options.onActivate !== 'function'
    ) {
      fail('invalid-options', 'Tray onActivate must be a function.')
    }

    if (trays.has(options.id)) {
      fail(
        'invalid-options',
        `Tray id ${JSON.stringify(options.id)} is already in use.`,
      )
    }

    if (options.menu !== undefined) {
      if (!Array.isArray(options.menu)) {
        fail('invalid-menu', 'Tray menu must be an array.')
      }

      validateMenu(options.menu)
    }

    const callbacks = new Map<string, MenuCallback>()
    const payload = asNativeOptions(options, callbacks)
    const handle = new TrayHandle(options, callbacks, backend, () => {
      trays.delete(options.id)
    })

    // Register first because the native host may deliver an event synchronously during creation.
    trays.set(options.id, handle)
    try {
      await backend.create(payload)
      return handle
    } catch (error) {
      trays.delete(options.id)
      throw normalizeError(error, 'registration-failed')
    }
  }

  async function showAppWindows(): Promise<boolean> {
    return backend.showWindows()
  }

  async function hideAppWindows(): Promise<void> {
    return backend.hideWindows()
  }

  async function toggleAppWindows(): Promise<boolean> {
    return backend.toggleWindows()
  }

  async function areAppWindowsVisible(): Promise<boolean> {
    return backend.windowsVisible()
  }

  async function keepAppResident(): Promise<AppResidency> {
    const token = `onyxia-tray-residency-${residencySequence++}`

    await backend.beginResidency(token)

    let active = true

    return {
      async release() {
        if (!active) {
          return
        }

        active = false
        await backend.endResidency(token)
      },
    }
  }

  return {
    getTrayAvailability,
    createTray,
    showAppWindows,
    hideAppWindows,
    toggleAppWindows,
    areAppWindowsVisible,
    keepAppResident,
  }
}
