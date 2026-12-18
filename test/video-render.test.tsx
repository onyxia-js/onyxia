import { expect, test } from 'bun:test'
import { useLayoutEffect } from 'react'
import { act, create } from 'react-test-renderer'
import { snapshot, useSnapshot } from 'onyxia/valtio'
import {
  useVideo,
  type VideoController,
  type VideoSurfaceProps,
  type VideoState,
} from 'onyxia/video'

test('video updates only subscribers to changed fields and retires old surfaces', async () => {
  const realm = globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean }
  const previous = realm.IS_REACT_ACT_ENVIRONMENT

  realm.IS_REACT_ACT_ENVIRONMENT = true

  const renders = { owner: 0, surface: 0, play: 0, clock: 0 }
  const updates: VideoState[] = []
  let report!: VideoSurfaceProps['report']
  let player!: VideoController
  let muted = false
  let target: number | undefined
  function Host(props: VideoSurfaceProps) {
    renders.surface++
    report = props.report
    muted = props.muted
    useLayoutEffect(() => {
      props.connect((command, position) => {
        if (command === 'seek') {
          target = position
        }
      })

      return () => props.connect(null)
    }, [props.connect])

    return null
  }

  const adapter = {
    Host,
    capabilities: { mute: true, playback: true, fill: true, nativeControls: false },
  }

  function Play({ player }: { player: VideoController }) {
    renders.play++

    const { playing } = useSnapshot(player.state$)

    return <button>{playing ? 'Pause' : 'Play'}</button>
  }

  function Clock({ player }: { player: VideoController }) {
    renders.clock++

    const state = useSnapshot(player.state$)
    const seek = player.getSeekProps(state)

    return <span>{seek.value}</span>
  }

  function Owner({ src, muted }: { src: string; muted?: boolean }) {
    renders.owner++
    player = useVideo({ src, muted, adapter, onTimeUpdate: (state) => updates.push(state) })
    return (
      <>
        {player.surface}
        <Play player={player} />
        <Clock player={player} />
      </>
    )
  }

  let root!: ReturnType<typeof create>

  try {
    await act(async () => {
      root = create(<Owner src="one" />)
    })

    const first = player
    const oldReport = report
    const { getSeekProps } = player

    expect(getSeekProps(snapshot(player.state$)).disabled).toBe(true)

    await act(async () => {
      report({ position: 200, duration: 1001, ready: true })
    })

    expect(renders).toEqual({ owner: 1, surface: 1, play: 1, clock: 2 })
    expect(root.root.findByType('span').children).toEqual(['0.2'])

    const seek = getSeekProps(snapshot(player.state$), (ms) => String(ms))

    expect(seek.format(0.2)).toBe('200')
    seek.onValueChange(seek.step * 11)
    expect(target).toBe(1001)
    await act(async () => {
      report({ playing: true })
    })

    expect(renders).toEqual({ owner: 1, surface: 1, play: 2, clock: 2 })
    expect(root.root.findByType('button').children).toEqual(['Pause'])
    await act(async () => {
      player.setMuted(true)
    })

    expect(muted).toBe(true)
    expect(renders).toEqual({ owner: 1, surface: 2, play: 2, clock: 2 })
    await act(async () => {
      root.update(<Owner src="one" muted={false} />)
    })

    expect(player).toBe(first)
    expect(muted).toBe(false)

    const beforeSeek = { ...renders }

    await act(async () => {
      player.setMuted(true)
      report({ position: 500 })
    })

    expect(muted).toBe(false)
    expect(renders).toEqual({ ...beforeSeek, clock: beforeSeek.clock + 1 })
    expect(root.root.findByType('span').children).toEqual(['0.5'])
    expect(updates[0].position).toBe(200)
    await act(async () => {
      root.update(<Owner src="two" />)
    })

    expect(player.state$).not.toBe(first.state$)
    await act(async () => {
      oldReport({ position: 900 })
      first.setMuted(false)
    })

    expect(player.currentTime()).toBe(0)
    expect(muted).toBe(true)
    expect(updates).toHaveLength(2)
  } finally {
    await act(async () => root?.unmount())
    realm.IS_REACT_ACT_ENVIRONMENT = previous
  }
})
