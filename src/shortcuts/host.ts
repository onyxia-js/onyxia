import type {
  ShortcutCapabilities,
  ShortcutEvent,
  ShortcutPlatform,
} from 'onyxia/shortcuts/engine/types/public.js'

import { delay, type ShortcutHost } from 'onyxia/shortcuts/host-types.js'

function browserWindow(target: object): Window | undefined {
  const node = target as {
    nodeType?: number
    defaultView?: Window | null
    ownerDocument?: { defaultView?: Window | null } | null
  }

  if (node.nodeType === 9) {
    return node.defaultView ?? undefined
  }

  return node.ownerDocument?.defaultView ?? undefined
}

function detectPlatform(): ShortcutPlatform {
  const userAgent =
    typeof navigator === 'undefined' ? '' : navigator.userAgent.toLowerCase()

  const platform =
    typeof navigator === 'undefined' ? '' : navigator.platform.toLowerCase()

  if (/iphone|ipad|ipod/.test(userAgent)) {
    return 'mac'
  }

  if (userAgent.includes('android')) {
    return 'linux'
  }

  if (platform.includes('mac') || userAgent.includes('mac os')) {
    return 'mac'
  }

  if (platform.includes('win')) {
    return 'windows'
  }

  if (platform.includes('linux') || userAgent.includes('linux')) {
    return 'linux'
  }

  return 'other'
}

function detectHostPlatform(): ShortcutCapabilities['platform'] {
  if (typeof document !== 'undefined') {
    return 'web'
  }

  const userAgent =
    typeof navigator === 'undefined' ? '' : navigator.userAgent.toLowerCase()

  const platform =
    typeof navigator === 'undefined' ? '' : navigator.platform.toLowerCase()

  if (/iphone|ipad|ipod/.test(userAgent)) {
    return 'ios'
  }

  if (userAgent.includes('android')) {
    return 'android'
  }

  if (platform.includes('mac') || userAgent.includes('mac os')) {
    return 'macos'
  }

  if (platform.includes('win')) {
    return 'windows'
  }

  if (platform.includes('linux') || userAgent.includes('linux')) {
    return 'linux'
  }

  return 'unknown'
}

export const host: ShortcutHost = {
  delay,
  platform(): ShortcutPlatform {
    return detectPlatform()
  },
  capabilities(target?: object): ShortcutCapabilities {
    const platform = detectHostPlatform()
    const dom =
      !!target &&
      !!browserWindow(target) &&
      typeof (target as EventTarget).addEventListener === 'function'

    return {
      platform,
      eventSource: dom ? 'dom' : 'caller',
      cancellation: dom ? 'supported' : 'event-dependent',
      globalRegistration: false,
      note: dom
        ? undefined
        : 'Forward focused One element onKeyDown/onKeyUp nativeEvent values to handleEvent; One does not expose a global native key stream.',
    }
  },
  subscribe(target, callbacks) {
    const boundary = target as EventTarget & {
      addEventListener?: EventTarget['addEventListener']
    }

    const owner = browserWindow(target)

    if (!owner || typeof boundary.addEventListener !== 'function') {
      return () => {}
    }

    const key = (event: Event) => callbacks.key(event as KeyboardEvent)
    const capture = (event: Event) =>
      callbacks.capture?.(event as KeyboardEvent)

    const reset = () => callbacks.reset()
    const hidden = () => {
      const targetNode = target as {
        nodeType?: number
        ownerDocument?: { hidden?: boolean } | null
      }

      const document =
        targetNode.nodeType === 9
          ? (target as { hidden?: boolean })
          : targetNode.ownerDocument

      if (document?.hidden) {
        reset()
      }
    }

    boundary.addEventListener('keydown', key)
    boundary.addEventListener('keyup', key)
    if (callbacks.capture) {
      boundary.addEventListener('keydown', capture, true)
    }

    owner?.addEventListener('blur', reset)

    const targetNode = target as {
      nodeType?: number
      ownerDocument?: {
        addEventListener?: EventTarget['addEventListener']
        removeEventListener?: EventTarget['removeEventListener']
      } | null
    }

    const document =
      targetNode.nodeType === 9
        ? (target as {
            addEventListener?: EventTarget['addEventListener']
            removeEventListener?: EventTarget['removeEventListener']
          })
        : targetNode.ownerDocument

    document?.addEventListener?.('visibilitychange', hidden)
    return () => {
      boundary.removeEventListener('keydown', key)
      boundary.removeEventListener('keyup', key)
      if (callbacks.capture) {
        boundary.removeEventListener('keydown', capture, true)
      }

      owner?.removeEventListener('blur', reset)
      document?.removeEventListener?.('visibilitychange', hidden)
    }
  },
  boundaryDepth(target, event: ShortcutEvent) {
    if (!target) {
      return Number.POSITIVE_INFINITY
    }

    const path = event.composedPath?.() ?? (event.target ? [event.target] : [])
    const index = path.indexOf(target)

    return index >= 0 ? index : undefined
  },
  isEditableTarget(target) {
    for (
      let node = target as {
        tagName?: string
        isContentEditable?: boolean
        parentElement?: object | null
        getAttribute?: (name: string) => string | null
      } | null;
      node;
      node = (node.parentElement as typeof node) ?? null
    ) {
      const tagName = node.tagName?.toUpperCase()

      if (
        tagName === 'INPUT' ||
        tagName === 'TEXTAREA' ||
        tagName === 'SELECT' ||
        node.isContentEditable
      ) {
        return true
      }

      const editable = node.getAttribute?.('contenteditable')

      if (editable === '' || editable === 'true') {
        return true
      }

      if (editable === 'false') {
        return false
      }
    }

    return false
  },
}
