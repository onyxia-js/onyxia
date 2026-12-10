import { expect, test } from 'bun:test'
import type { Message, Request } from '../src/richtext/bridge.ts'
import type { RichTextEditorHandle } from '../src/richtext/contract.ts'
import { openNativeSession } from '../src/richtext/native-session.ts'

function openEditor() {
  const requests: Request[] = []
  const errors: Error[] = []
  let handle!: RichTextEditorHandle

  const session = openNativeSession({
    send: (request) => requests.push(request),
    ready: (readyHandle) => {
      handle = readyHandle
    },
    onChange: () => {},
    onStateChange: () => {},
    onError: (error) => errors.push(error),
  })

  const receive = (event: Message) => session.message(JSON.stringify(event))

  receive({
    type: 'ready',
    html: '<p>Hello</p>',
    state: {
      selection: { anchor: 1, head: 1 },
      active: ['paragraph'],
      focused: false,
      editable: true,
      canIndent: false,
      canOutdent: false,
      canUndo: false,
      canRedo: false,
    },
  })

  return { ...session, receive, handle, requests, errors }
}

test('native editor serializes commands and updates HTML before acknowledging an edit', async () => {
  const editor = openEditor()

  try {
    const heading = editor.handle.apply('heading2')
    const undo = editor.handle.undo()

    await Promise.resolve()
    expect(editor.requests).toEqual([{ id: 1, command: ['apply', 'heading2'] }])
    editor.receive({ type: 'change', html: '<h2>Hello</h2>' })
    editor.receive({ type: 'result', id: 1, success: true })
    expect(await heading).toBe(true)
    expect(editor.handle.getHTML()).toBe('<h2>Hello</h2>')
    expect(editor.requests[1]).toEqual({ id: 2, command: ['undo'] })
    editor.receive({ type: 'change', html: '<p>Hello</p>' })
    editor.receive({ type: 'result', id: 2, success: true })
    expect(await undo).toBe(true)
    expect(editor.handle.getHTML()).toBe('<p>Hello</p>')
  } finally {
    editor.close()
  }
})

test('a native surface failure completes pending commands and discards stale results', async () => {
  const editor = openEditor()
  const edit = editor.handle.apply('bold')
  const undo = editor.handle.undo()

  await Promise.resolve()
  editor.fail('Editor process terminated')
  editor.receive({ type: 'result', id: 1, success: true })
  editor.receive({ type: 'change', html: '<p><strong>Hello</strong></p>' })

  expect(await edit).toBe(false)
  expect(await undo).toBe(false)
  expect(editor.requests).toHaveLength(1)
  expect(editor.errors.map((error) => error.message)).toEqual([
    'Editor process terminated',
  ])

  expect(editor.handle.getHTML()).toBe('<p>Hello</p>')
})
