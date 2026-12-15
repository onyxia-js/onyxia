import { expect, spyOn, test } from 'bun:test'
import { backend } from '../src/pulsar/backend'
import { playHaptic, type HapticEffect } from '../src/pulsar'

test('presets and patterns share playback without bypassing pattern validation', async () => {
  const preset = spyOn(backend, 'play').mockResolvedValue(true)
  const pattern = spyOn(backend, 'playPattern').mockResolvedValue(false)

  try {
    expect(await playHaptic('selection')).toBe(true)
    expect(preset).toHaveBeenCalledWith('SystemSelection')

    const pulse: HapticEffect = [
      { at: 0, intensity: 1, sharpness: 0.2 },
      { at: 60, intensity: 0 },
    ]

    expect(await playHaptic(pulse)).toBe(false)
    expect(pattern).toHaveBeenCalledWith([0, 60], [1, 0], [0.2, 0.5])
    expect(await playHaptic([pulse[0], pulse[0]])).toBe(false)
    expect(pattern).toHaveBeenCalledTimes(1)
    expect(preset).toHaveBeenCalledTimes(1)
  } finally {
    preset.mockRestore()
    pattern.mockRestore()
  }
})
