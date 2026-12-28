import { describe, expect, test } from 'bun:test'
import type { AudioPlayer, AudioStatus } from 'one'
import { makeSoundBank } from '../src/sounds/bank'

function fixture(initiallyLoaded = false) {
  const players: FakePlayer[] = []
  class FakePlayer {
    volume = 1
    removals = 0
    get removed() {
      return this.removals > 0
    }
    played = false
    listeners = new Set<(status: AudioStatus) => void>()
    status = {
      isLoaded: initiallyLoaded,
      playing: false,
      didJustFinish: false,
      error: null,
    } as AudioStatus
    constructor(readonly source: string) {
      players.push(this)
    }
    getStatus() {
      return this.status
    }
    addListener(_event: string, listener: (status: AudioStatus) => void) {
      this.listeners.add(listener)
      return { remove: () => this.listeners.delete(listener) }
    }
    update(status: Partial<AudioStatus>) {
      this.status = { ...this.status, ...status }
      for (const listener of [...this.listeners]) {
        listener(this.status)
      }
    }
    play() {
      this.played = true
    }
    remove() {
      this.removals++
    }
  }

  const create = (source: string) => new FakePlayer(source) as unknown as AudioPlayer

  return { players, create }
}

const host = { supported: true, userGestureRequired: true }

describe('sound bank', () => {
  test('preloads, overlaps, evicts the oldest voice, stops by name, and disposes', async () => {
    const f = fixture()
    const bank = makeSoundBank(f.create, host, { maxVoices: 2 })
    const loading = bank.load('tap', '/tap.wav')

    f.players[0]?.update({ isLoaded: true })
    await loading

    const first = bank.play('tap', { volume: 0.25 })

    expect(f.players[0]?.played).toBe(true)
    f.players[0]?.update({ playing: true })
    expect(await first).toBe(true)

    const second = bank.play('tap', { volume: 2 })

    f.players[1]?.update({ playing: true })
    expect(await second).toBe(true)

    const third = bank.play('tap')

    expect(f.players[0]?.removed).toBe(true)
    expect(f.players[1]?.volume).toBe(1)
    f.players[2]?.update({ didJustFinish: true })
    expect(await third).toBe(true)
    expect(f.players[2]?.removed).toBe(true)
    bank.stop('tap')
    expect(f.players[1]?.removed).toBe(true)
    bank.dispose()
    bank.dispose()
    expect(f.players[0]?.removed).toBe(true)
    expect(await bank.play('tap')).toBe(false)
    await expect(bank.load('tap', '/tap.wav')).rejects.toThrow('disposed')
  })

  test('replacement and disposal cancel pending loads and plays', async () => {
    const f = fixture()
    const bank = makeSoundBank(f.create, host)
    const firstLoad = bank.load('tap', '/old.wav')
    const pendingVoice = bank.play('tap')
    const nextLoad = bank.load('tap', '/new.wav')

    await expect(firstLoad).rejects.toThrow('cancelled')
    expect(await pendingVoice).toBe(false)
    expect(f.players[0]?.removed).toBe(true)
    expect(f.players[1]?.removed).toBe(true)
    bank.dispose()
    await expect(nextLoad).rejects.toThrow('cancelled')
    expect(f.players.map((player) => player.removals)).toEqual([1, 1, 1])
  })

  test('replacement and disposal cancel loads that became ready before settling', async () => {
    const f = fixture(true)
    const bank = makeSoundBank(f.create, host)
    const first = bank.load('tap', '/old.wav')
    const replacement = bank.load('tap', '/new.wav')

    await expect(first).rejects.toThrow('cancelled')
    await replacement

    const pending = bank.load('other', '/other.wav')

    bank.dispose()
    await expect(pending).rejects.toThrow('cancelled')
    expect(f.players.every((player) => player.removals === 1)).toBe(true)
  })

  test('reports load and playback failures, releases voices, and permits retry', async () => {
    const f = fixture()
    const bank = makeSoundBank(f.create, host)
    const badLoad = bank.load('bad', '/bad')

    f.players[0]?.update({ error: 'invalid format' })
    await expect(badLoad).rejects.toThrow('invalid format')
    expect(f.players[0]?.removed).toBe(true)
    expect(await bank.play('bad')).toBe(false)

    const loading = bank.load('tap', '/tap')

    f.players[1]?.update({ isLoaded: true })
    await loading

    const blocked = bank.play('tap')

    f.players[1]?.update({ error: 'gesture required' })
    expect(await blocked).toBe(false)
    expect(f.players[1]?.removed).toBe(true)

    const retry = bank.play('tap')

    f.players[2]?.update({ playing: true })
    expect(await retry).toBe(true)
    bank.dispose()
  })

  test('reports an unsupported host and handles invalid voice limits', async () => {
    const f = fixture()
    const unsupported = makeSoundBank(f.create, {
      supported: false,
      userGestureRequired: false,
      reason: 'No audio',
    })

    expect(unsupported.capabilities()).toEqual({
      supported: false,
      userGestureRequired: false,
      reason: 'No audio',
      maxVoices: 0,
    })

    await expect(unsupported.load('tap', '/tap')).rejects.toThrow('No audio')
    expect(await unsupported.play('tap')).toBe(false)
    expect(makeSoundBank(f.create, host, { maxVoices: NaN }).capabilities().maxVoices).toBe(6)

    expect(makeSoundBank(f.create, host, { maxVoices: 0 }).capabilities().maxVoices).toBe(1)
  })
})
