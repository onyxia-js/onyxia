import { type DevtoolsResume, connectDevtoolsBridge } from '@onyxia-js/devtools/bridge'
import { createWebDevtoolsInspector } from '@onyxia-js/devtools/bridge/web'
import type { TweakStore } from 'onyxia/tweaks'
import { useEffect, useState } from 'react'

const storageKey = 'onyxia.devtools.resume.v1'
type Pairing = DevtoolsResume & { ticket: string }

function readPairing(): Pairing | null {
  let saved: Pairing | null = null

  try {
    saved = JSON.parse(window.sessionStorage.getItem(storageKey) ?? 'null')
  } catch {}

  const url = new URL(window.location.href)
  const fragment = new URLSearchParams(url.hash.slice(1))
  const endpoint = fragment.get('onyxiaEndpoint')
  const grant = fragment.get('onyxiaTicket')

  if (endpoint && grant) {
    fragment.delete('onyxiaEndpoint')
    fragment.delete('onyxiaTicket')
    url.hash = fragment.toString()
    window.history.replaceState(window.history.state, '', url.toString())
    if (saved?.endpoint === endpoint && saved.ticket === grant) {
      return saved
    }

    const pairing = { endpoint, grant, ticket: grant }

    savePairing(pairing)
    return pairing
  }

  return saved
}

function savePairing(pairing: Pairing) {
  try {
    window.sessionStorage.setItem(storageKey, JSON.stringify(pairing))
  } catch {}
}

const messages = {
  local: 'Local only. Use bun run sandbox in devtools/ to open a paired tab.',
  connecting: 'Connecting to the DevTools relay…',
  connected: 'Relay connected. Change Step in Tweaks or run Increment in Actions.',
  reconnecting: 'Reconnecting to the relay… Local controls still work.',
  unavailable: 'Pairing unavailable. Use bun run sandbox in devtools/ to open a new tab.',
}

export function DevtoolsBridge({ tweaks }: { tweaks: TweakStore }) {
  const [status, setStatus] = useState<keyof typeof messages>('local')

  useEffect(() => {
    if (process.env.NODE_ENV !== 'development') {
      return
    }

    let stop: (() => void) | undefined
    const attach = () => {
      try {
        const pairing = readPairing()

        if (pairing) {
          setStatus('connecting')

          const listeners = new AbortController()

          const disconnect = connectDevtoolsBridge({
            captureConsole: true,
            ...pairing,
            label: 'Web',
            tweaks,
            inspector: createWebDevtoolsInspector(),
            openSocket(url) {
              try {
                const socket = new WebSocket(url)

                socket.addEventListener(
                  'close',
                  ({ code }) => setStatus(code === 1008 ? 'unavailable' : 'reconnecting'),
                  { signal: listeners.signal },
                )

                return socket
              } catch (error) {
                setStatus('reconnecting')
                throw error
              }
            },
            onResume(resume) {
              savePairing({ ...resume, ticket: pairing.ticket })
              setStatus('connected')
            },
          })

          stop = () => {
            listeners.abort()
            disconnect()
          }
        } else {
          setStatus('local')
        }
      } catch {
        setStatus('unavailable')
      }
    }

    const detach = () => {
      stop?.()
      stop = undefined
    }

    attach()
    window.addEventListener('pagehide', detach)
    window.addEventListener('pageshow', attachOnRestore)

    function attachOnRestore(event: PageTransitionEvent) {
      if (event.persisted) {
        attach()
      }
    }

    return () => {
      window.removeEventListener('pagehide', detach)
      window.removeEventListener('pageshow', attachOnRestore)
      detach()
    }
  }, [tweaks])

  return (
    <span role="status" data-testid="pairing-status">
      {messages[status]}
    </span>
  )
}
