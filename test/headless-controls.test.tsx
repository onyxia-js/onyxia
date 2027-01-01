import * as OneHost from 'one'
import * as values from 'one/values'
import * as renderer from '../src/lottie/renderer'
import { useRenderer as useAppleRenderer } from '../src/lottie/renderer.ios'
import { useRenderer as useMacRenderer } from '../src/lottie/renderer.macos'
import { useRenderer as useAndroidRenderer } from '../src/lottie/renderer.android'
import { useRenderer as useUnavailableRenderer } from '../src/lottie/renderer.linux'
import { useLottie as useSourceLottie } from '../src/lottie/use-lottie'
import { useLottie, type LottieEngine } from 'onyxia/lottie'
import { useLightboxContent, useLightboxViewer } from 'onyxia/lightbox'
import * as gestures from 'one/gestures'
import { useGridFilterDrafts, useGridRangeDraft } from 'onyxia/data-grid'
import { useCommandPalette } from 'onyxia/app-commands/palette'
import { createTweakStore, TweakProvider, useTweak } from 'onyxia/tweaks'
import { useFileInput } from 'onyxia/files/react'
import { expect, test, spyOn } from 'bun:test'
import { useState, type ReactNode } from 'react'
import { act, create } from 'react-test-renderer'
import {
  DateInput,
  TextInput,
  PinInput,
  useDateRangeInput,
  useCalendar,
  useSelect,
  useTabs,
  useSegmentedControl,
  useTypeahead,
  useColorArea,
  useColorField,
  useEasingEditor,
  useXYPad,
  usePinInput,
  ColorPicker,
  useColorPicker,
  useColorPickerContext,
  useTokenizer,
} from 'onyxia/controls'

import { useSortableList, useSortableRow } from 'onyxia/sortable-list'
import { usePowerSearch, type PowerSearchFilter } from 'onyxia/power-search'

async function withHook<T>(
  hook: () => T,
  run: (read: () => T) => Promise<void>,
  wrap: (child: ReactNode) => ReactNode = (child) => child,
) {
  const realm = globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean }
  const previous = realm.IS_REACT_ACT_ENVIRONMENT

  realm.IS_REACT_ACT_ENVIRONMENT = true

  let current: T
  let root: ReturnType<typeof create>
  function Probe() {
    current = hook()
    return null
  }

  try {
    await act(async () => {
      root = create(wrap(<Probe />))
    })

    await run(() => current)
  } finally {
    await act(async () => root?.unmount())
    realm.IS_REACT_ACT_ENVIRONMENT = previous
  }
}

test('tweaks validate shared editor values and skip equivalent overrides', async () => {
  const store = createTweakStore()

  await withHook(
    () => ({
      curve: useTweak([0, 0, 1, 1] as const, undefined, 'curve'),
      point: useTweak({ x: 0, y: 0 }, undefined, 'point'),
      spring: useTweak({ stiffness: 170, damping: 18 }, undefined, 'spring'),
    }),
    async (read) => {
      expect(store.set('curve', [2, 0, 1, 1])).toBe(false)
      expect(store.set('point', { x: 0, y: 2 })).toBe(false)
      expect(store.set('spring', { stiffness: 0, damping: 18 })).toBe(false)

      await act(async () => {
        expect(store.set('curve', [0.5, 0, 1, 1])).toBe(true)
        expect(store.set('point', { x: 0, y: 1 })).toBe(true)
        expect(store.set('spring', { stiffness: 120, damping: 18 })).toBe(true)
      })

      expect(read()).toEqual({
        curve: [0.5, 0, 1, 1],
        point: { x: 0, y: 1 },
        spring: { stiffness: 120, damping: 18 },
      })

      const entries = store.entries()

      expect(store.set('spring', { stiffness: 120, damping: 18 })).toBe(true)
      expect(store.entries()).toBe(entries)
    },
    (child) => <TweakProvider store={store}>{child}</TweakProvider>,
  )
})

test('filter drafts validate values, reject old editor updates and preserve read-only scope', async () => {
  const config = {
    fields: [
      {
        key: 'title',
        label: 'Title',
        operators: [
          { key: 'has', label: 'contains', kind: 'text' as const },
          { key: 'empty', label: 'is empty', kind: 'none' as const },
        ],
      },
    ],
  }

  const fixed = { id: 'fixed', field: 'title', operator: 'has', value: 'scope', readOnly: true }

  await withHook(
    () => {
      const [filters, onChange] = useState<readonly PowerSearchFilter[]>([fixed])

      return usePowerSearch({ filters, onChange, config })
    },
    async (read) => {
      await act(async () => {
        read().edit(fixed)
        read().remove(fixed)
      })

      expect(read().draft).toBeUndefined()
      await act(async () => read().add('title'))
      expect(read().canApply).toBe(false)

      const old = read().setValue

      await act(async () => read().setOperator('empty'))
      await act(async () => old('late'))
      expect(read().draft?.value).toBeNull()
      await act(async () => read().apply())

      const added = read().filters[1]

      expect(read().describe(added).text).toBe('Title is empty')
      await act(async () => read().edit(added))
      await act(async () => read().setOperator('has'))
      await act(async () => read().setValue('draft'))
      await act(async () => read().apply())
      expect(read().filters[1]).toMatchObject({ id: added.id, value: 'draft' })
      await act(async () => read().clear())
      expect(read().filters).toEqual([fixed])
    },
  )
})

test('a color preview and opacity edit can be committed together', async () => {
  const commits: string[] = []

  await withHook(
    () => useColorPicker({ defaultValue: '#000', onValueCommit: (value) => commits.push(value) }),
    async (read) => {
      await act(async () => {
        read().setValue('#ff0000')
        read().setAlpha(0.5)
        read().commit()
      })

      expect(read().hex).toBe('#ff000080')
      expect(commits).toEqual([read().hex])
      await act(async () => read().setValue('invalid', true))
      expect(commits).toHaveLength(1)
    },
  )
})

test('custom children use the enclosing picker and honor read-only state', async () => {
  await withHook(
    useColorPickerContext,
    async (read) => {
      await act(async () => read().setValue('#ff0000', true))
      expect(read().hex).toBe('#123456')
    },
    (child) => (
      <ColorPicker label="Color" defaultValue="#123456" readOnly>
        {child}
      </ColorPicker>
    ),
  )
})

test('token selection excludes duplicates and disabled choices and supports removal and clearing', async () => {
  const a = { label: 'Alpha', value: 'a' },
    b = { label: 'Beta', value: 'b' },
    locked = { label: 'Disabled', value: 'c', disabled: true }

  await withHook(
    () => useTokenizer({ options: [a, b, locked], minQueryLength: 0 }),
    async (read) => {
      await act(async () => read().select(a))
      await act(async () => {
        read().select(a)
        read().select(locked)
        read().suggestions.changeQuery('')
      })

      expect(read().selected).toEqual([a])
      expect(read().suggestions.results).toEqual([b, locked])
      expect(read().suggestions.active).toEqual(b)
      await act(async () => read().select(b))
      expect(read().suggestions.open).toBe(false)
      await act(async () => read().remove(a))
      expect(read().selected).toEqual([b])
      await act(async () => read().clear())
      expect(read().selected).toEqual([])
    },
  )
})

test('controlled tokens report changes without mutating app-owned selections', async () => {
  const first = { value: 'one', label: 'One' }
  const second = { value: 'two', label: 'Two' }
  const updates: string[][] = []
  const value = [first]

  await withHook(
    () =>
      useTokenizer({
        value,
        onValueChange: (items) => updates.push(items.map((item) => item.value)),
      }),
    async (read) => {
      await act(async () => read().select(second))
      expect(read().selected).toBe(value)
      expect(updates).toEqual([['one', 'two']])
    },
  )

  await withHook(
    () => useTokenizer({ value, disabled: true, onValueChange: () => updates.push([]) }),
    async (read) => {
      await act(async () => {
        read().suggestions.changeQuery('test')
        read().remove(first)
        read().clear()
        read().select(second)
      })

      expect(read().suggestions.open).toBe(false)
      expect(updates).toHaveLength(1)
    },
  )
})

test('opacity changes preserve the original RGB bytes', async () => {
  await withHook(
    () => useColorPicker({ defaultValue: '#123456' }),
    async (read) => {
      await act(async () => read().setAlpha(0.5))
      expect(read().hex).toBe('#12345680')
    },
  )
})

test('range fields share inclusive limits and disabled endpoints across presets and calendar selections', async () => {
  const range = { start: '2028-02-28', end: '2028-03-01' }
  const short = { ...range, end: '2028-02-29' }
  const changes: unknown[] = []

  await withHook(
    () =>
      useDateRangeInput({
        min: '2028-02-01',
        max: '2028-03-31',
        minDays: 3,
        maxDays: 4,
        isDateDisabled: (date) => date === '2028-03-02',
        presets: [
          { label: 'Leap day', value: range },
          { label: 'Short', value: short },
        ],
        onValueChange: (value) => changes.push(value),
      }),
    async (read) => {
      expect(read().presets.map((item) => item.disabled)).toEqual([false, true])
      expect(read().allowed({ ...range, start: '2028-02-30' })).toBe(false)
      expect(read().allowed({ ...range, end: '2028-03-02' })).toBe(false)
      expect(read().allowed({ ...range, end: '2028-03-03' })).toBe(false)
      await act(async () => read().toggle())
      await act(async () => read().select(short))
      expect(read().open).toBe(true)
      expect(changes).toEqual([])
      await act(async () => read().calendarProps.onValueChange(range))
      expect(read().open).toBe(false)
      expect(read().range).toEqual(range)
      expect(read().summary).toBeTruthy()
      await act(async () => read().clear())
      expect(read().range).toBeNull()
      expect(changes).toEqual([range, null])
    },
  )
})

test('controlled range selections wait for the owner and respect clearable', async () => {
  const original = { start: '2026-04-01', end: '2026-04-02' }
  const next = { start: '2026-05-01', end: '2026-05-02' }
  const changes: unknown[] = []

  await withHook(
    () =>
      useDateRangeInput({
        value: original,
        clearable: false,
        onValueChange: (value) => changes.push(value),
      }),
    async (read) => {
      await act(async () => {
        read().clear()
        read().select(next)
      })

      expect(read().range).toEqual(original)
      expect(changes).toEqual([next])
    },
  )
})

test('PIN slots mask accepted input and report a completed paste once', async () => {
  const complete: string[] = []

  await withHook(
    () =>
      usePinInput({
        length: 4,
        name: 'code',
        pattern: /^[0-9]+$/,
        secure: true,
        onComplete: (value) => complete.push(value),
      }),
    async (read) => {
      const enter = (value: string) =>
        act(async () => read().inputProps.onChange({ currentTarget: { value } }))

      await act(async () => read().inputProps.onFocus())
      await enter('12')
      expect(read().slots.map((slot) => slot.char)).toEqual(['•', '•', null, null])
      expect(read().slots[2].active).toBe(true)
      await enter('12xx')
      expect(read().inputProps.value).toBe('12')
      expect(read().inputProps.minLength).toBe(4)
      expect(read().inputProps.name).toBeUndefined()
      await enter('12345')
      await enter('1234')
      expect(complete).toEqual(['1234'])
      expect(read().inputProps.name).toBe('code')
      expect(read().inputProps.type).toBe('password')
      await act(async () => read().inputProps.onBlur())
      expect(read().focused).toBe(false)
    },
  )
})

test('read-only and disabled PIN fields reject changes', async () => {
  for (const options of [{ readOnly: true }, { disabled: true }]) {
    await withHook(
      () => usePinInput({ ...options, length: 1 }),
      async (read) => {
        await act(async () => read().inputProps.onChange({ currentTarget: { value: '1' } }))

        expect(read().slots[0].char).toBeNull()
      },
    )
  }
})

function press(key: string) {
  return {
    key,
    nativeEvent: { isComposing: false },
    preventDefault() {},
    stopPropagation() {},
  } as any
}

test('custom calendar skips disabled days and completes a range across months', async () => {
  await withHook(
    () =>
      useCalendar({
        mode: 'range',
        initialMonth: '2026-01-01',
        isDateDisabled: (date) => date === '2026-01-30',
      }),
    async (read) => {
      const button = (date: string) =>
        read().getDayProps(read().days.find((d) => d.value === date)!)

      await act(() => read().select('2026-01-30'))
      expect(read().anchor).toBeUndefined()
      await act(() => button('2026-01-29').onClick())
      await act(() => button('2026-01-29').onKeyDown(press('ArrowRight')))
      expect(button('2026-01-31').tabIndex).toBe(0)
      await act(() => button('2026-01-31').onKeyDown(press('ArrowRight')))
      expect(button('2026-02-01').tabIndex).toBe(0)
      await act(() => button('2026-02-01').onClick())
      expect(read().selected).toEqual({ start: '2026-01-29', end: '2026-02-01' })
      expect(button('2026-02-01')['aria-selected']).toBe(true)
      await act(() => button('2026-02-03').onClick())
      await act(() => button('2026-02-03').onKeyDown(press('Escape')))
      expect(read().anchor).toBeUndefined()
    },
  )
})

test('custom suggestions bind active options and commit with Enter', async () => {
  const a = { label: 'A', value: 'a' },
    b = { label: 'B', value: 'b' }

  await withHook(
    () => useTypeahead({ options: [a, b], minQueryLength: 0 }),
    async (read) => {
      await act(() => read().inputProps.onFocus())
      expect(read().inputProps['aria-activedescendant']).toBe(read().getOptionProps(a).id)
      await act(() => read().inputProps.onKeyDown(press('ArrowDown')))
      await act(() => read().inputProps.onKeyDown(press('Enter')))
      expect(read().selected).toEqual(b)
      expect(read().open).toBe(false)
      await act(() => read().clear())
      expect(read().selected).toBeNull()
    },
  )

  await withHook(
    () => useTokenizer({ options: [a, b], minQueryLength: 0 }),
    async (read) => {
      await act(() => read().inputProps.onFocus())
      await act(() => read().getOptionProps(a).onClick())
      await act(() => read().inputProps.onFocus())
      expect(read().suggestions.results).toEqual([b])
    },
  )
})

test('custom color controls discard drafts and commit keyboard edits', async () => {
  const commits: string[] = []

  await withHook(
    () => {
      const picker = useColorPicker({
        defaultValue: '#ff0000',
        onValueCommit: (v) => commits.push(v),
      })

      return { field: useColorField(picker), area: useColorArea(picker) }
    },
    async (read) => {
      await act(() => read().field.onChange({ currentTarget: { value: '#000' } } as any))
      for (const key of ['Enter', 'Escape']) {
        const event = press(key)

        event.nativeEvent.isComposing = true
        await act(() => read().field.onKeyDown(event))
        expect(read().field.value).toBe('#000')
        expect(commits).toEqual([])
      }

      await act(() => read().field.onKeyDown(press('Escape')))
      expect(read().field.value).toBe('#ff0000')
      await act(() => read().area.onKeyDown(press('ArrowDown')))
      expect(commits).toEqual([read().field.value])
    },
  )
})

test('custom easing playback snapshots the curve on each replay', async () => {
  // One's host gesture hook uses its own React dispatcher outside a One app.
  const gesture = spyOn(gestures, 'useGesture').mockImplementation(() => () => {})

  try {
    await withHook(
      () => useEasingEditor({ label: 'Curve' }),
      async (read) => {
        await act(() => read().replay())

        const first = read().playback

        await act(() => read().commit([0, 0, 1, 1]))
        expect(read().playback).toBe(first)
        await act(() => read().replay())
        expect(read().playback).toEqual({ id: 2, curve: [0, 0, 1, 1] })
      },
    )
  } finally {
    gesture.mockRestore()
  }
})

test('custom file fields can remove and clear controlled attachments', async () => {
  const file = { name: 'one' },
    other = { name: 'two' }

  const changes: unknown[] = []

  await withHook(
    () =>
      useFileInput({
        value: [file, other] as any,
        multiple: true,
        selectionMode: 'append',
        onChange: (files) => changes.push(files),
      }),
    async (read) => {
      await act(() =>
        read()
          .getRemoveProps(read().files[0], 0)
          .onClick({ currentTarget: {} } as any),
      )

      await act(() => read().clearProps.onClick())
      expect(changes).toEqual([[other], []])
    },
  )
})

test('headless palette filters and executes without a provider', async () => {
  const calls: string[] = []
  const commands = ['First', 'Second'].map((value) => ({
    value,
    label: value,
    run() {
      calls.push(value)
    },
  }))

  await withHook(
    () => useCommandPalette({ commands }),
    async (read) => {
      await act(() => read().controller.open())
      await act(() => read().setQuery('sec'))
      expect(read().activeCommand?.value).toBe('Second')
      expect(read().getInputProps()['aria-controls']).toBe(read().listProps.id)
      await act(async () => {
        read().getInputProps().onKeyDown?.(press('Enter'))
      })

      expect(calls).toEqual(['Second'])
      expect(read().open).toBe(false)
      expect(read().query).toBe('')
    },
  )
})

test('filter drafts retain pending siblings and share reset keys', async () => {
  await withHook(
    () => useGridFilterDrafts(),
    async (read) => {
      const drafts = read().columnFilterDrafts

      await act(() => {
        drafts.setPending('a', true)
        drafts.setPending('b', true)
        drafts.setPending('a', false)
      })

      expect(read().columnFilterPending).toBe(true)
      await act(() => read().resetDrafts())
      expect(read().columnFilterDrafts.resetKey).not.toBe(drafts.resetKey)
      await act(() => drafts.setPending('b', false))
      expect(read().columnFilterPending).toBe(false)
    },
  )
})

test('a custom grid invalidates pending ranges without a DataGrid provider', async () => {
  await withHook(
    () => {
      const filters = useGridFilterDrafts()
      const range = useGridRangeDraft(undefined, () => {}, 'number', filters.columnFilterDrafts)

      return { filters, range }
    },
    async (read) => {
      await act(() => read().range.setMin('42'))
      expect(read().filters.columnFilterPending).toBe(true)
      await act(() => read().filters.resetDrafts())
      expect(read().range.min).toBe('')
      expect(read().filters.columnFilterPending).toBe(false)
    },
  )
})

test('custom lightbox scope respects child keys and handles paging and dismissal', async () => {
  const events: (number | boolean)[] = []
  const viewer = {
    media: [{}, {}],
    index: 0,
    morph: { presented: true },
    onIndexChange: (index: number) => events.push(index),
    onOpenChange: (open: boolean) => events.push(open),
  }

  await withHook(
    () => useLightboxContent(viewer as any),
    async (read) => {
      read().onKeyDown({ ...press('ArrowRight'), target: { closest: () => true } })
      read().onKeyDown(press('ArrowLeft'))
      read().onKeyDown(press('ArrowRight'))
      read().onKeyDown(press('Escape'))
      expect(events).toEqual([1, false])
    },
  )
})

test('a graph handle only commits accepted drags in graph coordinates', async () => {
  const gesture = spyOn(gestures, 'useGesture').mockImplementation(() => () => {})
  const pan = spyOn(gestures.Gestures, 'pan')
  const ref = {
    current: {
      getBoundingClientRect: () => ({ left: 10, top: 20, width: 200, height: 100 }),
    } as HTMLDivElement,
  }

  const axis = { min: 0, max: 100, step: 1 }
  let accept = false

  try {
    await withHook(
      () => useXYPad({ label: 'Handle', xAxis: axis, yAxis: axis }, { ref, begin: () => accept }),
      async (read) => {
        const point = { windowX: 60, windowY: 95 } as gestures.GestureEvent
        function drag() {
          const options = pan.mock.calls.at(-1)![0]!

          options.onStart?.(point)
          options.onFinalize?.(point, true)
        }

        await act(drag)
        expect(read().current).toEqual({ x: 0, y: 0 })
        accept = true
        await act(drag)
        expect(read().current).toEqual({ x: 25, y: 75 })
      },
    )
  } finally {
    pan.mockRestore()
    gesture.mockRestore()
  }
})

test.each([
  ['Android', useAndroidRenderer],
  ['Apple', useAppleRenderer],
] as const)(
  '%s Lottie starts loading on attachment and cancels when detached',
  async (_, usePlatformRenderer) => {
    const signals: AbortSignal[] = []
    const fetcher = spyOn(globalThis, 'fetch').mockImplementation(
      (_input, init) =>
        new Promise<Response>((_, reject) => {
          const signal = init!.signal!

          signals.push(signal)
          signal.addEventListener('abort', () => reject(signal.reason), { once: true })
        }),
    )

    expect(useMacRenderer).toBe(useAppleRenderer)

    const platform = spyOn(renderer, 'useRenderer').mockImplementation(usePlatformRenderer)

    try {
      await withHook(
        () => useSourceLottie({ source: { url: 'https://example.invalid/test.json' } }),
        async (read) => {
          expect(read().surface).toBeTruthy()
          expect(signals).toHaveLength(0)
          await act(() => read().attach({} as HTMLDivElement))
          expect(read().state.status).toBe('loading')
          expect(signals).toHaveLength(1)
          await act(() => read().attach(null))
          expect(signals[0].aborted).toBe(true)
          expect(read().state.status).toBe('idle')
        },
      )
    } finally {
      platform.mockRestore()
      fetcher.mockRestore()
    }
  },
)

test('Lottie defaults to the browser renderer without an engine argument', async () => {
  await withHook(
    () => useLottie({ source: { data: '{}' } }),
    async (read) => {
      expect(read().surface).toBeNull()
      await act(async () => {
        read().attach({} as HTMLDivElement)
      })

      expect(read().state.error?.message).toContain('browser DOM')
    },
  )
})

test('a host without a built-in Lottie renderer reports the failure through playback state', async () => {
  const platform = spyOn(renderer, 'useRenderer').mockImplementation(useUnavailableRenderer)

  try {
    await withHook(
      () => useSourceLottie({ source: { data: '{}' } }),
      async (read) => {
        await act(async () => {
          read().attach({} as HTMLDivElement)
        })

        expect(read().state.status).toBe('error')
        expect(read().state.error?.message).toContain('unavailable')
      },
    )
  } finally {
    platform.mockRestore()
  }
})

test('optional custom Lottie engines retain their host type and cleanup', async () => {
  const events: string[] = []
  const engine: LottieEngine<{ name: string }> = async ({ host }) => {
    events.push(host.name)
    return {
      duration: 1000,
      player: {
        configure() {},
        play() {},
        pause() {},
        seek() {},
        destroy() {
          events.push('destroy')
        },
      },
    }
  }

  await withHook(
    () => useLottie({ source: { data: '{}' } }, engine),
    async (read) => {
      await act(async () => {
        read().attach({ name: 'custom' })
      })

      expect(read().state.status).toBe('ready')
      expect(read().surface).toBeNull()
    },
  )

  expect(events).toEqual(['custom', 'destroy'])
})

test('the viewer shares fitted geometry, motion and zoom actions with the public interaction hook', async () => {
  const mocks = [
    ...mockControlHost(),
    spyOn(values, 'useDerive').mockImplementation((get) => ({ get }) as any),
    spyOn(values, 'useDeriveFields').mockImplementation(
      (get) =>
        Object.fromEntries(
          Object.keys(get()).map((key) => [key, { get: () => get()[key] }]),
        ) as any,
    ),
  ]

  try {
    await withHook(
      () =>
        useLightboxViewer({
          media: [{ src: 'a.jpg', alt: 'a', width: 400, height: 200 }],
          index: 0,
          open: true,
          onOpenChange() {},
          onIndexChange() {},
          triggerScroll: false,
        }),
      async (read) => {
        const node = {
          getBoundingClientRect: () => ({ left: 0, top: 0, width: 300, height: 300 }),
        } as HTMLElement

        await act(() => {
          read().viewportProps.ref(node)
          read().interaction.measure()
        })

        expect(read().frame).toEqual({ x: 0, y: 75, w: 300, h: 150 })
        expect(read().trackMotion.image).toBe(read().interaction.motion.imageX)
        expect(read().controls.zoomIn).toBe(read().interaction.zoomIn)
        await act(async () => {
          read().controls.zoomIn()
        })

        expect(read().interaction.motion.scale.get()).toBe(1.5)
      },
    )
  } finally {
    for (const mock of mocks) {
      mock.mockRestore()
    }
  }
})

function mockControlHost() {
  return [
    spyOn(OneHost, 'useWindowSize').mockReturnValue({ width: 300, height: 300 }),
    spyOn(OneHost, 'useReducedMotion').mockReturnValue(true),
    spyOn(gestures, 'useGesture').mockImplementation(() => () => {}),
    spyOn(values, 'useValue').mockImplementation(
      (initial) =>
        useState(() => {
          let value = initial

          return {
            get: () => value,
            set: (next: number) => {
              value = next
            },
            stopAnimation() {},
            subscribe: () => () => {},
          }
        })[0] as any,
    ),
  ]
}

const options = [
  { value: 'a', label: 'Apple' },
  { value: 'b', label: 'Apricot', disabled: true },
  { value: 'c', label: 'Cherry' },
]

test('custom select filters bulk changes, retains hidden choices and links keyboard focus', async () => {
  const mocks = mockControlHost()

  try {
    await withHook(
      () =>
        useSelect({
          label: 'Fruit',
          options,
          multiple: true,
          searchable: true,
          name: 'fruit',
          defaultValue: ['c'],
          selectAll: true,
          clearable: true,
        }),
      async (read) => {
        await act(() => read().triggerProps.onClick())
        await act(() => read().inputProps.onChange({ currentTarget: { value: 'ap' } } as any))
        expect(read().rows.map((row) => row.value)).toEqual([null, 'a', 'b'])
        await act(() => read().rows[0].props.onClick())
        expect(read().hiddenInputs.map((input) => input.value)).toEqual(['c', 'a'])
        expect(read().allSelected).toBe(true)
        await act(() => read().inputProps.onKeyDown(press('ArrowDown')))
        expect(read().inputProps['aria-activedescendant']).toBe(read().rows[1].props.id)
        await act(() => read().toggleAll())
        expect(read().values).toEqual(['c'])
        await act(() => read().doneProps.onClick())
        expect(read().query).toBe('')
        await act(() => read().clearProps.onClick())
        expect(read().values).toEqual([])
      },
    )
  } finally {
    for (const mock of mocks) {
      mock.mockRestore()
    }
  }
})

test('custom controlled radios request changes only for enabled choices', async () => {
  const changes: string[] = []

  await withHook(
    () =>
      useSegmentedControl({
        label: 'Fruit',
        options,
        name: 'fruit',
        value: 'a',
        onValueChange: (value) => changes.push(value),
      }),
    async (read) => {
      read().select('b')
      read()
        .getInputProps(options[2])
        .onChange({ currentTarget: { checked: true } } as any)

      expect(changes).toEqual(['c'])
      expect(read().getInputProps(options[0])).toMatchObject({ name: 'fruit', checked: true })
    },
  )
})

test('manual tabs skip disabled choices and link the activated panel', async () => {
  const mocks = mockControlHost()

  try {
    await withHook(
      () => useTabs({ label: 'Fruit', options, activateOnFocus: false }),
      async (read) => {
        let focused = false
        const last = read().getTabProps(options[2])

        last.ref({
          focus() {
            focused = true
          },
        } as any)

        read().getTabProps(options[0]).onKeyDown(press('ArrowRight'))
        expect(focused).toBe(true)
        expect(read().selected).toBe('a')
        await act(() => last.onClick())
        expect(read().getPanelProps(options[2])).toMatchObject({
          hidden: false,
          id: last['aria-controls'],
          'aria-labelledby': last.id,
        })

        expect(read().shouldRenderPanel(options[0])).toBe(false)
      },
    )
  } finally {
    for (const mock of mocks) {
      mock.mockRestore()
    }
  }
})

test('custom sortable rows preview, cancel and commit keyboard moves', async () => {
  const mocks = mockControlHost()
  const previous = globalThis.cancelAnimationFrame

  globalThis.cancelAnimationFrame = () => {}
  try {
    const moves: string[][] = []

    await withHook(
      () => {
        const list = useSortableList({
          items: ['a', 'b', 'c'],
          getId: (item) => item,
          onReorder: (items) => moves.push(items),
        })

        return { list, row: useSortableRow(list, 0) }
      },
      async (read) => {
        const key = (name: string) =>
          act(() =>
            read().row.handleProps.onKeyDown({
              ...press(name),
              currentTarget: { ownerDocument: { activeElement: null } },
            }),
          )

        await key(' ')
        await key('End')
        expect(read().row.projectedIndex).toBe(2)
        expect(read().list.retainedIndices).toContain(0)
        await key('Escape')
        expect(moves).toEqual([])
        await key('Enter')
        await key('ArrowDown')
        await key('Enter')
        expect(moves).toEqual([['b', 'a', 'c']])
      },
    )
  } finally {
    if (previous) {
      globalThis.cancelAnimationFrame = previous
    } else {
      Reflect.deleteProperty(globalThis, 'cancelAnimationFrame')
    }

    for (const mock of mocks) {
      mock.mockRestore()
    }
  }
})

import {
  useVectorInput,
  useGradientPicker,
  useStepper,
  useAngleInput,
  useAnchorPicker,
  formatGradient,
} from 'onyxia/controls'

import { useSnapshot } from 'onyxia/valtio'

test('design controls respect bounds, wrapping and disabled edits', async () => {
  const gesture = spyOn(gestures, 'useGesture').mockImplementation(() => () => {})

  try {
    await withHook(
      () => ({
        stepper: useStepper({ label: 'Count', min: 1, max: 6, step: 2 }),
        angle: useAngleInput({ label: 'Tilt' }),
        anchor: useAnchorPicker({ label: 'Origin', disabled: true }),
      }),
      async (read) => {
        await act(async () => {
          read().stepper.setValue(99)
          read().angle.setValue(-15)
          read().anchor.setValue('right')
        })

        expect(read().angle.value).toBe(345)
        expect(read().anchor.value).toBe('center')
        expect(read().stepper.value).toBe(5)
        expect(read().stepper.canIncrement).toBe(false)
      },
    )
  } finally {
    gesture.mockRestore()
  }
})

test('linked axes and stop selection notify only their subscribers', async () => {
  let renders = 0

  await withHook(
    () => {
      const vector = useVectorInput({ label: 'Size', defaultValue: [0, 4], linked: true })
      const gradient = useGradientPicker({ label: 'Fill' })
      const linked = useSnapshot(vector.state$).linked
      const selected = useSnapshot(gradient.state$).selected

      renders++
      return { vector, gradient, linked, selected }
    },
    async (read) => {
      const { vector, gradient } = read()
      const before = renders

      await act(async () => {
        vector.setAxis(0, 2)
        gradient.setGeometry({ kind: 'conic' })
      })

      expect(vector.state$.value).toEqual([2, 6])
      expect(renders).toBe(before)
      await act(async () => {
        vector.setAxis(0, 4)
        vector.toggleLinked()
        gradient.addStop(60)
      })

      expect(vector.state$.value).toEqual([4, 12])
      expect(read().linked).toBe(false)
      expect(read().selected).toBe(1)
      expect(read().gradient).toBe(gradient)
      await act(async () => {
        gradient.setStop({ position: 100, color: '#ffffff' })
        gradient.setStop({ position: 40 })
      })

      expect(formatGradient(gradient.state$.value)).toContain(
        'conic-gradient(from 90deg at 50% 50%, #334488 0%, #ffffff 40%',
      )

      await act(async () => {
        gradient.removeStop()
        gradient.removeStop()
      })

      expect(gradient.state$.value.stops.length).toBe(2)
    },
  )
})

import {
  parseGradient,
  usePathEditor,
  useRangeDrag,
  useProgressEditor,
  useSeedInput,
  useMonitor,
} from 'onyxia/controls'

test('gradient import distributes omitted stops, preserves geometry and rejects invalid edits', async () => {
  const gradient = parseGradient('linear-gradient(to right, #000, rgb(10, 20, 30), #fff 80%)')

  expect(gradient?.stops[1].position).toBe(40)
  expect(gradient?.angle).toBe(90)
  expect(parseGradient('radial-gradient(ellipse at top right, #abc, transparent)')?.center).toEqual(
    [100, 0],
  )

  expect(
    parseGradient('conic-gradient(from 0.5turn at 20% 40%, #000 90deg, #fff)')?.stops[0].position,
  ).toBe(25)

  expect(parseGradient('linear-gradient(#000 90%, #fff 20%)')).toBeUndefined()
  await withHook(
    () => useGradientPicker({ label: 'Fill' }),
    async (read) => {
      await act(async () => {
        expect(read().paste('linear-gradient(#abc, #fff)')).toBe(true)
        expect(read().paste('bad')).toBe(false)
      })

      expect(read().state$.value.stops[0].color).toBe('#abc')
    },
  )
})

test('path subdivision preserves the curve, invalid paths and cancelled strokes preserve edits', async () => {
  let renders = 0
  const edits: string[] = []

  await withHook(
    () => {
      const editor = usePathEditor({
        label: 'Trail',
        defaultValue: 'M 0 0 C 0 10 10 10 10 0',
        onValueChange: (d) => edits.push(d),
      })

      const drawing = useSnapshot(editor.state$).drawing

      renders++
      return { editor, drawing }
    },
    async (read) => {
      const { editor } = read()
      const before = renders

      await act(async () => {
        editor.insert(0)
      })

      expect(edits[0]).toBe('M 0 0 C 0 5 2.5 7.5 5 7.5 C 7.5 7.5 10 5 10 0')
      expect(renders).toBe(before)
      expect(editor.setPath('M 1 1 L 0 0')).toBe(false)
      await act(async () => {
        editor.draw()
      })

      expect(read().drawing).toBe(true)

      const e = {
        pointerId: 1,
        button: 0,
        clientX: 0,
        clientY: 1,
        currentTarget: {
          setPointerCapture() {},
          getBoundingClientRect: () => ({ width: 270, height: 134, left: 0, top: 0 }),
        },
      } as unknown as React.PointerEvent<HTMLDivElement>

      await act(async () => {
        editor.surfaceProps.onPointerDown(e)
        editor.surfaceProps.onPointerMove({ ...e, clientX: 50 })
        editor.cancel()
      })

      expect(editor.state$.points.length).toBe(7)
      expect(edits.length).toBe(1)
    },
  )
})

test('range drag preserves span at the end of the track', async () => {
  await withHook(
    () => useRangeDrag({ dragRange: true, defaultValue: [10, 30], step: 5 }),
    async (read) => {
      read().track.current = { getBoundingClientRect: () => ({ width: 200 }) } as HTMLDivElement

      const e = {
        pointerId: 1,
        button: 0,
        clientX: 30,
        stopPropagation() {},
        currentTarget: { setPointerCapture() {} },
      } as unknown as React.PointerEvent<HTMLDivElement>

      await act(async () => {
        read().fillProps.onPointerDown!(e)
        read().fillProps.onPointerUp!({ ...e, clientX: 200 })
      })

      expect(read().rootProps.value).toEqual([80, 100])
    },
  )
})

test('old frames cannot resume paused playback or notify play-only consumers', async () => {
  const frames: FrameRequestCallback[] = []
  const request = globalThis.requestAnimationFrame,
    cancel = globalThis.cancelAnimationFrame

  globalThis.requestAnimationFrame = (fn) => frames.push(fn)
  globalThis.cancelAnimationFrame = () => {}

  let renders = 0

  try {
    await withHook(
      () => {
        const control = useProgressEditor({ label: 'Travel', duration: 10 })
        const playing = useSnapshot(control.state$).playing

        renders++
        return { control, playing }
      },
      async (read) => {
        const { control } = read()

        await act(async () => {
          control.play()
          control.seek(0.4)
          control.play()
        })

        expect(read().playing).toBe(true)

        const before = renders

        await act(async () => {
          frames[0](performance.now() + 20000)
        })

        expect(control.state$.value).toBe(0.4)
        await act(async () => {
          frames[1](performance.now() + 1000)
        })

        expect(control.state$.value).toBeGreaterThan(0.49)
        expect(renders).toBe(before)
        await act(async () => {
          frames[2](performance.now() + 20000)
        })

        expect(read().playing).toBe(false)
        expect(control.state$.value).toBe(1)
      },
    )
  } finally {
    globalThis.requestAnimationFrame = request
    globalThis.cancelAnimationFrame = cancel
  }
})

test('roll excludes the active seed and inactive monitors never poll', async () => {
  const gesture = spyOn(gestures, 'useGesture').mockImplementation(() => () => {})
  let reads = 0

  try {
    await withHook(
      () => ({
        seed: useSeedInput({ label: 'Pattern', min: 5, max: 6 }),
        monitor: useMonitor({ label: 'Count', active: false, read: () => ++reads }),
      }),
      async (read) => {
        await act(async () => read().seed.roll())
        expect(read().seed.value).toBe(6)
        expect(reads).toBe(0)
      },
    )
  } finally {
    gesture.mockRestore()
  }
})

import { useCoordinateField } from 'onyxia/controls'

test('custom decimal fields preserve drafts and commit only valid numbers', async () => {
  const commits: number[] = []

  await withHook(
    () => useCoordinateField({ min: -5, max: 5, value: 2, commit: (n) => commits.push(n) }),
    async (read) => {
      const key = (key: string) => read().inputProps.onKeyDown({ key, preventDefault() {} })

      await act(async () => read().inputProps.onChange({ currentTarget: { value: '-' } }))
      expect(read().inputProps['aria-invalid']).toBe(true)
      await act(async () => read().inputProps.onBlur())
      expect(commits).toEqual([])
      await act(async () => key('Escape'))
      expect(read().text).toBe('2')
      await act(async () => read().edit('6'))
      expect(read().error).toBeDefined()
      await act(async () => read().edit('-3.5'))
      await act(async () => key('Enter'))
      expect(commits).toEqual([-3.5])
    },
  )
})

test('custom CSS fields and stop buttons track only their own rendering reads', async () => {
  let fields = 0,
    buttons = 0

  let picker!: ReturnType<typeof useGradientPicker>
  let field!: ReturnType<typeof picker.getCssProps>
  let button!: ReturnType<typeof picker.getStopProps>
  function Field() {
    fields++
    field = picker.getCssProps(useSnapshot(picker.state$))
    return (
      <input value={field.value} onChange={(e) => field.onValueChange(e.currentTarget.value)} />
    )
  }

  function Stop() {
    buttons++
    button = picker.getStopProps(useSnapshot(picker.state$), 1)
    return <button {...button}>Stop</button>
  }

  function Owner() {
    picker = useGradientPicker({ label: 'Fill' })
    return (
      <>
        <Field />
        <Stop />
      </>
    )
  }

  await withHook(
    () => null,
    async () => {
      const before = fields,
        initial = buttons

      await act(async () => button.onClick())
      expect(button['aria-pressed']).toBe(true)
      expect(buttons).toBeGreaterThan(initial)
      expect(fields).toBe(before)

      const count = buttons

      await act(async () => field.onValueChange('linear-gradient('))
      expect(field.error).toBeDefined()
      expect(field.value).toBe('linear-gradient(')
      expect(buttons).toBe(count)
      await act(async () => field.onKeyDown({ key: 'Escape' }))
      expect(field.error).toBeUndefined()
      await act(async () => button.onKeyDown({ key: 'ArrowLeft', preventDefault() {} }))
      expect(field.value).toContain('99%')
      await act(async () => picker.addStop(40))
      await act(async () => button.onKeyDown({ key: 'Delete', preventDefault() {} }))
      expect(picker.state$.value.stops).toHaveLength(2)
    },
    () => <Owner />,
  )
})

test('a custom SVG preview tracks geometry independently of drawing mode', async () => {
  let renders = 0

  await withHook(
    () => {
      const editor = usePathEditor({ label: 'Trail' })
      const path = editor.getPath(useSnapshot(editor.state$))

      renders++
      return { editor, path }
    },
    async (read) => {
      const { editor, path } = read()
      const before = renders

      await act(async () => editor.draw())
      expect(renders).toBe(before)
      await act(async () => {
        editor.setPath('M 0 1 C 2 3 4 5 6 7')
      })

      expect(read().path).not.toBe(path)
      expect(read().path).toBe('M 0 1 C 2 3 4 5 6 7')
    },
  )
})

test('custom numeric, anchor, range and monitor markup updates only its own field', async () => {
  const gesture = spyOn(gestures, 'useGesture').mockImplementation(() => () => {})
  const counts = [0, 0, 0, 0, 0, 0]
  const actions: Array<() => void> = []
  let metric = ''
  function Count() {
    const count = useStepper({ label: 'Count' })

    counts[0]++
    actions[0] = count.increment
    return <button onClick={count.increment}>{count.value}</button>
  }

  function Tilt() {
    const angle = useAngleInput({ label: 'Tilt' })

    counts[1]++
    actions[1] = () =>
      angle.dialProps.onKeyDown({ key: 'ArrowRight', shiftKey: true, preventDefault() {} })

    return <button {...angle.dialProps}>{angle.value}</button>
  }

  function Origin() {
    const anchor = useAnchorPicker({ label: 'Origin' })

    counts[2]++

    const point = anchor.getPointProps('right')

    actions[2] = point.onClick
    return <button {...point}>{anchor.value}</button>
  }

  function Seed() {
    const seed = useSeedInput({ label: 'Seed', max: 1 })

    counts[3]++
    actions[3] = seed.roll
    return <button onClick={seed.roll}>{seed.value}</button>
  }

  function Band() {
    const range = useRangeDrag({ dragRange: true, defaultValue: [10, 20] })

    counts[4]++
    actions[4] = () =>
      range.rootProps.onValueChange?.([30, 40], {
        reason: 'keyboard',
        event: undefined,
        canceled: false,
        cancel() {},
      })

    return (
      <div ref={range.track}>
        <div {...range.fillProps}>{range.rootProps.value?.join(' ')}</div>
      </div>
    )
  }

  function Metric() {
    const [active, start] = useState(false)
    const monitor = useMonitor({ label: 'Time', read: () => 3.25, active, interval: 60000 })

    counts[5]++
    actions[5] = () => start(true)
    metric = monitor.text
    return <span>{metric}</span>
  }

  try {
    await withHook(
      () => null,
      async () => {
        for (const [i, action] of actions.entries()) {
          const before = counts.slice()

          await act(async () => action())
          expect(counts[i]).toBeGreaterThan(before[i])
          expect(counts.filter((_, j) => i !== j)).toEqual(before.filter((_, j) => i !== j))
        }

        expect(metric).toBe('3.25')
      },
      () => (
        <>
          <Count />
          <Tilt />
          <Origin />
          <Seed />
          <Band />
          <Metric />
        </>
      ),
    )
  } finally {
    gesture.mockRestore()
  }
})

test('invalid date edits survive blur and exclude the stale form value until corrected', async () => {
  let root!: ReturnType<typeof create>

  await act(async () => {
    root = create(
      <DateInput
        name="delivery"
        form="order"
        locale="en-US"
        defaultValue={new Date(2026, 1, 12)}
      />,
    )
  })

  const day = () => root.root.findByProps({ 'aria-label': 'day' }).props
  const hidden = () => root.root.findByProps({ type: 'hidden' }).props
  const edit = (value: string) => act(async () => day().onChange({ currentTarget: { value } }))

  for (const value of ['31', '']) {
    await edit(value)
    await act(async () =>
      root.root.findByProps({ role: 'group' }).props.onBlur({ relatedTarget: null }),
    )

    expect(day()).toMatchObject({ value, form: 'order', pattern: '(?!)' })
    expect(hidden().disabled).toBe(true)
  }

  await edit('20')
  expect(day().pattern).toBeUndefined()
  expect(hidden()).toMatchObject({ value: '2026-02-20', disabled: false })
  await act(async () => root.unmount())
})

test('replacing a controlled date discards invalid segments before the next edit', async () => {
  let root!: ReturnType<typeof create>
  let changed: Date | null = null
  function field(value: Date) {
    return (
      <DateInput
        locale="en-US"
        value={value}
        onValueChange={(next) => {
          changed = next
        }}
      />
    )
  }

  await act(async () => {
    root = create(field(new Date(2026, 1, 12)))
  })

  const day = () => root.root.findByProps({ 'aria-label': 'day' }).props

  await act(async () => day().onChange({ currentTarget: { value: '31' } }))
  await act(async () => root.update(field(new Date(2027, 3, 15))))
  expect(day().value).toBe('15')
  expect(day().pattern).toBeUndefined()
  await act(async () => day().onChange({ currentTarget: { value: '20' } }))
  expect(changed).toEqual(new Date(2027, 3, 20))
  await act(async () => root.unmount())
})

test('a partial prefilled PIN has a browser constraint even before user input', async () => {
  await withHook(
    () => usePinInput({ defaultValue: '1', length: 4, name: 'code', required: true }),
    async (read) => {
      expect(read().inputProps.name).toBeUndefined()
      expect(read().inputProps.pattern).toBe('.{4}')
    },
  )
})

test('suggestions reload the same query and ignore stale results after switching accounts', async () => {
  for (const multiple of [false, true]) {
    const requests: {
      account: string
      signal: AbortSignal
      resolve: (items: { label: string; value: string }[]) => void
    }[] = []

    await withHook(
      () => {
        const [account, switchTo] = useState('A')
        const options = {
          dataScope: account,
          debounceMs: 0,
          loadOptions: (_: string, signal: AbortSignal) =>
            new Promise<{ label: string; value: string }[]>((resolve) =>
              requests.push({ account, signal, resolve }),
            ),
        }

        const field = multiple ? useTokenizer(options).suggestions : useTypeahead(options)

        return { field, switchTo }
      },
      async (read) => {
        await act(async () => read().field.changeQuery('ana'))
        await Bun.sleep(10)
        await act(async () => read().switchTo('B'))
        expect(requests[0].signal.aborted).toBe(true)
        await Bun.sleep(10)
        expect(requests.map((r) => r.account)).toEqual(['A', 'B'])

        const result = { value: 'b', label: 'Ana B' }

        await act(async () => requests[1].resolve([result]))
        await act(async () => requests[0].resolve([{ value: 'a', label: 'Ana A' }]))
        expect(read().field.results).toEqual([result])
        await act(async () => read().switchTo('C'))
        expect(read().field.results).toEqual([])
      },
    )
  }
})

test('form reset restores uncontrolled editors only when accepted', async () => {
  const form = new EventTarget()
  let root!: ReturnType<typeof create>

  await act(async () => {
    root = create(
      <>
        <DateInput locale="en-US" defaultValue={new Date(2026, 1, 12)} />
        <PinInput label="Code" defaultValue="1" length={4} />
        <TextInput label="Notes" clearable defaultValue="original" />
      </>,
      { createNodeMock: () => ({ form }) },
    )
  })

  const inputs = () => root.root.findAllByType('input').map((i) => i.props)
  const edit = (index: number, value: string) =>
    act(async () => inputs()[index].onChange({ currentTarget: { value } }))

  await edit(1, '31')
  await edit(3, '1234')
  await edit(4, 'edited')

  const reset = () =>
    act(async () => {
      form.dispatchEvent(new Event('reset', { cancelable: true }))
      await Bun.sleep(5)
    })

  form.addEventListener('reset', (e) => queueMicrotask(() => e.preventDefault()), { once: true })
  await reset()
  expect(inputs().map((p) => p.value)).toEqual(['02', '31', '2026', '1234', 'edited'])
  await reset()
  expect(inputs().map((p) => p.value)).toEqual(['02', '12', '2026', '1', 'original'])
  await act(async () => root.unmount())
})
