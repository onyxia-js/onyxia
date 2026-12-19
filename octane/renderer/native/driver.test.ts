import { expect, test } from 'bun:test'
import {
  defineUniversalComponent,
  universalComponent,
  universalPlan,
  universalValue,
  useState,
} from 'octane/universal/native'

import { Switch } from './controls'
import { Draggable, ScrollView, ScrollRow, listeners } from './interaction'
import { mount, type View, type Mutation } from './driver'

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

test('refs identify one committed view until unmount, even across rerenders', () => {
  const changes: Mutation[] = []
  const attached: View[] = []
  let releases = 0
  const ref = (view: View) => {
    attached.push(view)
    return () => {
      releases++
    }
  }

  const plan = universalPlan('one', {
    kind: 'host',
    type: 'button',
    bindings: [
      ['ref', 0],
      ['onPress', 1],
    ],
    children: [{ kind: 'text', slot: 2 }],
  })

  const App = defineUniversalComponent('one', () => {
    const [count, setCount] = useState(0, 0)

    return universalValue(plan, [ref, () => setCount(count + 1), String(count)])
  })

  const root = mount({ commit: (batch) => changes.push(...batch) }, App)
  const view = changes.find((c) => c.op === 'press')!.view

  expect(attached[0]).toBe(view)
  expect(Object.isFrozen(view)).toBe(true)
  root.press(view)
  root.flush()
  expect(changes.filter((c) => c.op === 'text').at(-1)?.value).toBe('1')
  expect(attached.length).toBe(1)
  expect(releases).toBe(0)
  root.dispose()
  expect(releases).toBe(1)
})

test('drag listeners see the latest render and detach on disposal', () => {
  const changes: Mutation[] = []
  const seen: number[] = []
  const App = defineUniversalComponent('one', () => {
    const [n, set] = useState(0, 0)

    return universalComponent('one', Draggable, {
      onDrag: (x: number) => {
        seen.push(n + x)
        set(n + 1)
      },
      children: 'Drag',
    })
  })

  const root = mount({ commit: (batch) => changes.push(...batch) }, App)
  const drag = changes.find((c) => c.op === 'create' && c.view.kind === 'drag')!.view

  listeners(drag)!.onDrag!(10)
  root.flush()
  listeners(drag)!.onDrag!(10)
  expect(seen).toEqual([10, 11])
  root.dispose()
  expect(listeners(drag)).toBeUndefined()
})

test('scroll viewport owns a nonshrinking content view and releases its listener', () => {
  const changes: Mutation[] = []
  const seen: number[] = []
  const App = defineUniversalComponent('one', () =>
    universalComponent('one', ScrollView, {
      onScroll: (y: number) => seen.push(y),
      children: universalComponent('one', ScrollRow, { children: 'Row' }),
    }),
  )

  const root = mount({ commit: (batch) => changes.push(...batch) }, App)
  const views = changes.filter((c) => c.op === 'create').map((c) => c.view)

  expect(views.map((v) => v.kind)).toEqual(['scroll', 'content', 'row', '#text'])
  listeners(views[0])!.onScroll!(45)
  expect(seen).toEqual([45])
  root.dispose()
  expect(listeners(views[0])).toBeUndefined()
})
