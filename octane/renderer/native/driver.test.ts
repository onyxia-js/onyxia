import { expect, test } from 'bun:test'
import {
  defineUniversalComponent,
  universalComponent,
  universalPlan,
  universalValue,
  useState,
} from 'octane/universal/native'

import { TextInput, TextArea, editorHandles } from './input'
import { CheckboxInput, Switch } from './controls'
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

test('an uncontrolled multiline field owns its value and releases ref access on unmount', () => {
  const changes: Mutation[] = []
  const ref = { current: null as null | { value: string; focus(): void; blur(): void } }
  const calls: string[] = []
  const App = defineUniversalComponent('one', () =>
    universalComponent('one', TextArea, {
      ref,
      placeholder: 'Notes',
      defaultValue: 'first',
      onValueChange: (value: string) => calls.push(value),
    }),
  )

  const root = mount({ commit: (batch) => changes.push(...batch) }, App)
  const field = changes.find((c) => c.op === 'field')!
  const handle = ref.current!

  expect(field.view.kind).toBe('textarea')
  expect(field.value.value).toBe('first')
  editorHandles.set(field.view, {
    value: 'first',
    focus() {
      calls.push('focus')
    },
    blur() {
      calls.push('blur')
    },
  })

  handle.focus()
  expect(handle.value).toBe('first')
  listeners(field.view)!.onValueChange!('two\nlines')
  root.flush()
  expect(changes.filter((c) => c.op === 'field').at(-1)?.value.value).toBe('two\nlines')
  handle.blur()
  root.dispose()
  expect(ref.current).toBeNull()
  expect(listeners(field.view)).toBeUndefined()
  handle.focus()
  expect(calls).toEqual(['focus', 'two\nlines', 'blur'])
})

test('a controlled field renders the parent value after a transformed edit', () => {
  const changes: Mutation[] = []
  const App = defineUniversalComponent('one', () => {
    const [value, set] = useState('old', 0)

    return universalComponent('one', TextInput, {
      value,
      defaultValue: 'ignored',
      maxLength: 9,
      onValueChange: (next: string) => set(next.toUpperCase()),
    })
  })

  const root = mount({ commit: (batch) => changes.push(...batch) }, App)
  const field = changes.find((c) => c.op === 'field')!

  expect(field.value.value).toBe('old')
  expect(field.value.maxLength).toBe(9)
  listeners(field.view)!.onValueChange!('new')
  root.flush()

  const updated = changes.filter((c) => c.op === 'field').at(-1)!

  expect(updated.view).toBe(field.view)
  expect(updated.value.value).toBe('NEW')
  root.dispose()
})

test('checkbox updates state and removes stale inline styles without replacing its host', () => {
  const changes: Mutation[] = []
  const toggles: boolean[] = []
  const App = defineUniversalComponent('one', () => {
    const [checked, setChecked] = useState(false, 0)

    return universalComponent('one', CheckboxInput, {
      checked,
      label: 'Digest',
      className: 'digest',
      style: checked ? undefined : { backgroundColor: 'red' },
      onChange(event) {
        toggles.push(event.target.checked)
        setChecked(event.currentTarget.checked)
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

  const view = changes.find((c) => c.op === 'press')!.view

  root.press(view)
  root.flush()

  const states = changes.filter((c) => c.op === 'switch')

  expect(states.map((c) => c.value.checked)).toEqual([false, true])
  expect(states.every((c) => c.view === view && c.value.checkbox)).toBe(true)

  const updates = changes.filter((c) => c.op === 'appearance')

  expect(updates.at(-1)?.prior?.style).toEqual({ backgroundColor: 'red' })
  expect(updates.at(-1)?.value.style).toBeUndefined()
  expect(updates.at(-1)?.value.className).toBe('digest')
  root.dispose()
  root.press(view)
  expect(toggles).toEqual([true])
})

test('disabled, read-only and canceled checkbox presses leave the mixed value alone', () => {
  for (const props of [
    { disabled: true },
    { readOnly: true },
    { onClick: (e) => e.preventDefault() },
  ]) {
    const changes: Mutation[] = []
    const App = defineUniversalComponent('one', () =>
      universalComponent('one', CheckboxInput, {
        ...props,
        label: 'All',
        indeterminate: true,
        onChange() {
          throw Error('unexpected change')
        },
      }),
    )

    const root = mount(
      {
        commit(batch) {
          changes.push(...batch)
        },
      },
      App,
    )

    root.press(changes.find((c) => c.op === 'press')!.view)
    root.flush()
    expect(changes.filter((c) => c.op === 'switch').map((c) => c.value.mixed)).toEqual([true])
    root.dispose()
  }
})

test('compiled CSS records preserve module order and replace a repeated registration', async () => {
  const { registerNativeStylesheet, installStylesheets } = await import('./styles')

  registerNativeStylesheet('home', 'AA==', 'pcss')
  registerNativeStylesheet('next', 'Af8=', 'pcss')
  registerNativeStylesheet('home', 'Ag==', 'pcss')

  const records: unknown[] = []

  installStylesheets({
    setCssSheet(op, id, position, bytes) {
      records.push([op, id, position, Array.from(bytes!)])
    },
  })

  expect(records).toEqual([
    [1, 1, 0, [2]],
    [1, 2, 1, [1, 255]],
  ])

  expect(() => registerNativeStylesheet('raw', '.box{}', 'css')).toThrow('compiled One stylesheet')
})
