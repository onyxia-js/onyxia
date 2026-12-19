import { expect, test } from 'bun:test'
import { defineUniversalComponent, universalComponent } from 'octane/universal/native'
import { mount, type Mutation } from './driver'
import { RadioList, CheckboxList, SegmentedControl, ProgressBar } from './choices'

const options = [
  { label: 'Disabled', value: 'x', disabled: true },
  { label: 'A', value: 'a' },
  { label: 'B', value: 'b' },
]

function fixture(Component, props) {
  const changes: Mutation[] = []
  const App = defineUniversalComponent('one', () => universalComponent('one', Component, props))
  const root = mount(
    {
      commit(batch) {
        changes.push(...batch)
      },
    },
    App,
  )

  const rows = changes.filter((c) => c.op === 'switch')

  return {
    changes,
    rows,
    press(index: number) {
      root.press(rows[index].view)
      root.flush()
    },
    dispose: root.dispose,
  }
}

test('segments default to the first enabled value and ignore repeat and disabled presses', () => {
  const values: string[] = []
  const list = fixture(SegmentedControl, {
    label: 'Time',
    options,
    onValueChange: (v) => values.push(v),
  })

  expect(list.rows.map((c) => c.value.checked)).toEqual([false, true, false])
  for (const index of [0, 1, 2, 2]) {
    list.press(index)
  }

  expect(values).toEqual(['b'])
  list.dispose()
})

test('controlled radios wait for the parent, including a null selection', () => {
  const values: string[] = []
  const list = fixture(RadioList, {
    label: 'Time',
    options,
    value: null,
    defaultValue: 'a',
    onValueChange: (v) => values.push(v),
  })

  expect(list.rows.some((c) => c.value.checked)).toBe(false)
  list.press(2)
  expect(values).toEqual(['b'])
  expect(list.changes.filter((c) => c.op === 'switch').some((c) => c.value.checked)).toBe(false)
  list.dispose()
})

test('checkbox groups toggle independently without mutating the initial values', () => {
  const values: string[][] = []
  const list = fixture(CheckboxList, {
    label: 'Time',
    options,
    defaultValue: Object.freeze(['a']),
    onValueChange: (v) => values.push(v),
  })

  for (const index of [2, 1, 0, 2]) {
    list.press(index)
  }

  expect(values).toEqual([['a', 'b'], ['b'], []])
  list.dispose()
})

test('progress clamps fill percentages and announces unknown totals', () => {
  for (const [value, formatted] of [
    [null, 'In progress'],
    [1, '0%'],
    [15, '50%'],
    [21, '100%'],
  ] as const) {
    const progress = fixture(ProgressBar, {
      label: 'Downloads',
      min: 10,
      max: 20,
      value,
      locale: 'en-US',
    })

    expect(progress.changes.find((c) => c.op === 'progress')?.value).toEqual({
      label: 'Downloads',
      value: formatted,
    })

    expect(progress.changes.filter((c) => c.op === 'appearance').at(-1)?.value.style?.width).toBe(
      value === null ? '0%' : formatted,
    )

    progress.dispose()
  }
})
