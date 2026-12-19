import { expect, test } from 'bun:test'
import { defineUniversalComponent, universalComponent, useState } from 'octane/universal/native'
import { Switch } from './controls'
import { mount, type Mutation } from './driver'

test('native switch commits the controlled value and ignores taps after disposal', () => {
  const changes: Mutation[] = []
  const values: boolean[] = []
  const App = defineUniversalComponent('one', () => {
    const [checked, setChecked] = useState(false, 0)

    return universalComponent('one', Switch, {
      label: 'Alerts',
      checked,
      onCheckedChange(next: boolean) {
        values.push(next)
        setChecked(next)
      },
    })
  })

  const root = mount(
    {
      commit(batch) {
        changes.push(...batch)
      },
    },
    App,
  )

  const press = changes.find((change) => change.op === 'press')

  expect(press?.enabled).toBe(true)
  root.press(press!.view)
  root.flush()
  expect(
    changes.filter((change) => change.op === 'switch').map((change) => change.value.checked),
  ).toEqual([false, true])

  expect(changes.filter((change) => change.op === 'text').map((change) => change.value)).toEqual([
    'Alerts · Off',
    'Alerts · On',
  ])

  root.dispose()
  root.press(press!.view)
  expect(values).toEqual([true])
})
