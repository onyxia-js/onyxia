import { expect, test } from 'bun:test'
import { NativeRichTextModel } from '../dist/richtext/native-engine.js'

test('repeated text edits use the selected range and the textarea caret', () => {
  const html = '<p><a href="https://one.test">a</a>a</p>'

  for (const reversed of [false, true]) {
    const model = new NativeRichTextModel(html)

    model.setSelection(reversed ? { anchor: 2, head: 1 } : { anchor: 1, head: 2 })
    model.replaceText('a')
    expect(model.getHTML()).toBe('<p>a</p>')
    expect(model.getState().selection.head).toBe(1)
  }

  const backspace = new NativeRichTextModel(html)

  backspace.setSelection({ anchor: 2, head: 2 })
  backspace.replaceText('a', 0)
  expect(backspace.getHTML()).toBe('<p>a</p>')

  const insertion = new NativeRichTextModel('<p><strong>A</strong>A</p>')

  insertion.replaceText('AAA', 1)
  expect(insertion.getState().selection.head).toBe(2)
  expect(insertion.getHTML()).toBe('<p><strong>AA</strong>A</p>')
})

test.each(['bulletList', 'orderedList', 'blockquote'] as const)(
  'first character inside an empty %s stays in one block',
  (format) => {
    const model = new NativeRichTextModel('<p></p>')

    expect(model.apply(format)).toBe(true)
    expect(model.positionAtOffset(0)).toBe(model.getState().selection.head)

    const before = model.getHTML()

    model.replaceText('X')
    expect(model.getHTML()).toBe(before.replace('<p></p>', '<p>X</p>'))
    expect(model.getText()).toBe('X')
  },
)

test('multiline paste publishes one completed change and one undo step', () => {
  const model = new NativeRichTextModel('<p>Original</p>')

  model.setSelection({ anchor: 1, head: 9 })

  const changes: string[] = []

  model.subscribe(() => changes.push(model.getHTML()))
  model.replaceText('one\ntwo\nthree')
  expect(changes).toEqual(['<p>one</p><p>two</p><p>three</p>'])
  expect(model.undo()).toBe(true)
  expect(model.getHTML()).toBe('<p>Original</p>')
  expect(model.redo()).toBe(true)
  expect(model.getHTML()).toBe(changes[0])
})

test.each(['<ul><li><p>ab</p></li></ul>', '<pre><code>ab</code></pre>'])(
  'multiline block paste preserves structure in %s',
  (html) => {
    const model = new NativeRichTextModel(html)

    model.replaceText('a\nx\nb')
    expect(model.getText()).toBe('a\nx\nb')
    expect(model.getHTML().startsWith(html.slice(0, 4))).toBe(true)
    model.undo()
    expect(model.getHTML()).toBe(html)
  },
)

test('native link commands reject unavailable edits and support stored links at the caret', async () => {
  for (const html of ['<pre><code>abc</code></pre>', '<p><code>abc</code></p>']) {
    const model = new NativeRichTextModel(html)
    let focused = 0
    const handle = model.handle(
      () => {
        focused++
      },
      () => {},
    )

    for (const head of [2, 4]) {
      await handle.setSelection({ anchor: 2, head })
      expect(await handle.linkTo('https://one.test')).toBe(false)
      expect(await handle.removeLink()).toBe(false)
    }

    expect(focused).toBe(0)
    expect(model.getHTML()).toBe(html)
  }

  const model = new NativeRichTextModel('<p></p>')

  expect(model.linkTo('https://one.test')).toBe(true)
  expect(model.removeLink()).toBe(true)
  expect(model.removeLink()).toBe(false)
  expect(model.linkTo('https://one.test')).toBe(true)
  model.replaceText('A')
  expect(model.getHTML()).toContain('href="https://one.test"')
})
