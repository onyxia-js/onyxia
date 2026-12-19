import { handleOf } from '@one/runtime/core/web/handle'
import { defineUniversalComponent, universalPlan, universalValue } from 'octane/universal/native'
import { videoRecord } from '@one/runtime/android/media-records'
import { ContainerKind, ContainerRecord } from '@one/runtime/ios/container-record'
import { sendNativeContainer } from '@one/runtime/ios/container-events'
import { listeners, useEvents } from './interaction'
import type { View } from './driver'

// One services can install a second copy of the container dispatcher.
// Own only live video handles and forward every other event unchanged.
const players = new Map()
let restore
function subscribe(node, listener) {
  if (!players.size) {
    const previous = globalThis.peachContainerEvent
    const dispatch = (low, high, event, payload) => {
      const receive = players.get(handleOf(low, high))

      if (!receive) {
        return previous?.(low, high, event, payload)
      }

      receive({ event, payload: typeof payload === 'string' ? JSON.parse(payload) : payload })
    }

    globalThis.peachContainerEvent = dispatch
    restore = () => {
      if (globalThis.peachContainerEvent === dispatch) {
        globalThis.peachContainerEvent = previous
      }
    }
  }

  players.set(node, listener)
  return () => {
    players.delete(node)
    if (!players.size) {
      restore()
      restore = undefined
    }
  }
}

const player = universalPlan('one', {
  kind: 'host',
  type: 'video',
  bindings: [
    ['src', 0],
    ['style', 1],
    ['ref', 2],
    ['playing', 3],
  ],
})

export const Video = defineUniversalComponent('one', (props) =>
  universalValue(player, [
    props.src,
    { width: props.width, height: props.height, flexShrink: 0 },
    useEvents(props),
    !!props.playing,
  ]),
)

export function attachVideo(core, node: number, view: View) {
  const android = PLATFORM === 'android'
  let ended = false
  let current = ''
  let revision = 0
  let playing = false

  const unsubscribe = subscribe(node, ({ event, payload }) => {
    const handlers = listeners(view)

    if (event === 'loadedmetadata' || event === 'onNativeVideoPlayerVideoReady') {
      handlers?.onReady?.()
    }

    if (event === 'error' || event === 'onNativeVideoPlayerVideoError') {
      handlers?.onError?.()
    }

    if (event === 'ended') {
      handlers?.onEnded?.()
    }

    if (event === 'onNativeVideoPlayerPlaybackStatus') {
      if (!ended && payload.state === 'ended') {
        handlers?.onEnded?.()
      }

      ended = payload.state === 'ended'
    }
  })

  return {
    update(src: string, next: boolean) {
      const changed = src !== current

      if (!changed && next === playing) {
        return
      }

      current = src
      playing = next
      if (changed) {
        ended = false
      }

      const command = playing ? 'play' : 'pause'

      if (android) {
        sendNativeContainer(
          node,
          'androidVideo',
          videoRecord({
            url: src,
            contentFit: 'contain',
            command,
            commandRevision: ++revision,
          }).bytes(),
        )
      } else {
        if (changed) {
          const record = new ContainerRecord(ContainerKind.video)
            .string(src)
            .flag(false)
            .flag(false)
            .flag(true)
            .flag(false)

          sendNativeContainer(node, 'video', record.bytes())
        }

        if (!changed || playing) {
          core.videoCommand(node, command)
        }
      }
    },
    detach() {
      unsubscribe()
    },
  }
}
