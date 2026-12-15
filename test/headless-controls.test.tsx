import { expect, test } from 'bun:test'
import { useState, type ReactNode } from 'react'
import { act, create } from 'react-test-renderer'
import { ColorPicker, useColorPicker, useColorPickerContext, useTokenizer } from 'onyxia/controls'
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
