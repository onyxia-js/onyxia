import { expect, test } from 'bun:test'
import { analyzeSpring } from '../src/controls/spring-value.ts'
import { isSnapshot, parseCommand } from '../src/devtools/protocol.ts'

test('measures spring overshoot and the last crossing of the settling band', () => {
  const response = analyzeSpring({ stiffness: 100, damping: 10 })

  expect(response.overshootPercent).toBeCloseTo(16.303, 2)
  expect(response.settlingMs).toBe(808)
  expect(response.samples[0]).toEqual({ at: 0, value: 0 })
  expect(response.samples.at(-1)?.at).toBe(response.durationMs)

  for (const sample of response.samples.filter(
    ({ at }) => at > (response.settlingMs ?? Infinity) + 1,
  )) {
    expect(Math.abs(sample.value - 1)).toBeLessThanOrEqual(0.02)
  }
})

test('critical and overdamped springs approach the target without overshoot', () => {
  const critical = analyzeSpring({ stiffness: 100, damping: 20 })
  const overdamped = analyzeSpring({ stiffness: 100, damping: 30 })

  expect(critical.settlingMs).toBe(583)
  expect(overdamped.settlingMs).toBeGreaterThan(critical.settlingMs ?? Infinity)

  for (const { samples, overshootPercent } of [critical, overdamped]) {
    expect(overshootPercent).toBe(0)
    expect(
      samples.every(
        ({ value }, index) =>
          value >= (samples[index - 1]?.value ?? 0) && value <= 1,
      ),
    ).toBe(true)
  }
})

test('bounds previews of undamped or very slow springs', () => {
  const undamped = analyzeSpring({ stiffness: 100, damping: 0 })
  const slow = analyzeSpring({ stiffness: 1, damping: 100 })

  expect(undamped.overshootPercent).toBe(100)
  expect(undamped.settlingMs).toBeNull()
  expect(slow.settlingMs).toBeNull()
  expect(slow.durationMs).toBe(8000)
  expect(undamped.samples.length).toBeLessThanOrEqual(481)
})

test('spring tweak frames require a complete pair within the editor bounds', () => {
  const value = { stiffness: 170, damping: 18 }
  const command = { type: 'tweak.set', id: 'demo.spring', value }
  const entry = {
    id: command.id,
    name: 'Spring',
    input: { type: 'spring' },
    value,
    override: null,
  }

  expect(parseCommand(command)).toEqual(command)
  expect(
    parseCommand({ ...command, value: { stiffness: 170 } }),
  ).toBeUndefined()

  expect(
    parseCommand({ ...command, value: { stiffness: 0, damping: 18 } }),
  ).toBeUndefined()

  expect(
    parseCommand({ ...command, value: { stiffness: 170, damping: -1 } }),
  ).toBeUndefined()

  expect(isSnapshot({ actions: [], tweaks: [entry] })).toBe(true)
  expect(
    isSnapshot({
      actions: [],
      tweaks: [{ ...entry, override: { x: 0, y: 0 } }],
    }),
  ).toBe(false)
})
