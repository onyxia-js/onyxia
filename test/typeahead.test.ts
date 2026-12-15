import { expect, test } from 'bun:test'
import { createElement } from 'react'
import { act, create } from 'react-test-renderer'
import { Typeahead, type TypeaheadProps } from '../src/controls/typeahead'

async function withField(
  props: TypeaheadProps,
  run: (input: () => Record<string, any>) => Promise<void>,
) {
  const realm = globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean }
  const previous = realm.IS_REACT_ACT_ENVIRONMENT

  realm.IS_REACT_ACT_ENVIRONMENT = true

  let field: ReturnType<typeof create>

  try {
    await act(async () => {
      field = create(createElement(Typeahead, props))
    })

    await run(() => field.root.findByType('input').props)
  } finally {
    await act(async () => field?.unmount())
    realm.IS_REACT_ACT_ENVIRONMENT = previous
  }
}

const inbox = { value: 'inbox', label: 'Inbox' }
const later = { value: 'later', label: 'Later' }

test('keyboard selection skips disabled options and restores the selection on Escape', async () => {
  const options = [inbox, { value: 'archive', label: 'Archive', disabled: true }, later]

  await withField({ label: 'Mailbox', options, minQueryLength: 0 }, async (input) => {
    const press = (key: string) =>
      act(async () => {
        input().onKeyDown({ key, nativeEvent: {}, preventDefault() {}, stopPropagation() {} })
      })

    await act(async () => input().onFocus())
    expect(input()['aria-activedescendant']).toBe(input()['aria-controls'] + '-0')
    await press('ArrowDown')
    expect(input()['aria-activedescendant']).toBe(input()['aria-controls'] + '-2')
    await press('Enter')
    expect(input().value).toBe('Later')
    expect(input()['aria-expanded']).toBe(false)
    await act(async () => input().onChange({ currentTarget: { value: 'In' } }))
    await press('Escape')
    expect(input().value).toBe('Later')
    expect(input()['aria-expanded']).toBe(false)
  })
})

test('composition delays remote search and a cancelled result cannot overwrite a repeated query', async () => {
  const requests: { signal: AbortSignal; resolve: (options: (typeof inbox)[]) => void }[] = []

  await withField(
    {
      label: 'Mailbox',
      debounceMs: 0,
      loadOptions: (_, signal) => new Promise((resolve) => requests.push({ signal, resolve })),
    },
    async (input) => {
      const event = { currentTarget: { value: 'mail' } }

      await act(async () => input().onCompositionStart(event))
      await act(async () => input().onChange(event))
      await Bun.sleep(5)
      expect(requests).toHaveLength(0)
      await act(async () => input().onCompositionEnd(event))
      await Bun.sleep(5)
      await act(async () => input().onChange({ currentTarget: { value: '' } }))
      expect(requests[0].signal.aborted).toBe(true)
      await act(async () => input().onChange(event))
      await Bun.sleep(5)
      await act(async () => requests[1].resolve([later]))
      await act(async () => requests[0].resolve([inbox]))
      await act(async () =>
        input().onKeyDown({ key: 'Enter', nativeEvent: {}, preventDefault() {} }),
      )

      expect(input().value).toBe('Later')
    },
  )
})
