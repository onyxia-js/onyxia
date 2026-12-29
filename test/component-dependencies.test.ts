import { expect, test } from 'bun:test'
import { createToaster } from '../src/controls/toaster'

test('published code and types are independent of UI SDK', async () => {
  const dependencies: string[] = []

  for await (const file of new Bun.Glob('**/*.{js,d.ts}').scan('dist')) {
    expect(file.startsWith('ui-sdk/')).toBe(false)

    const text = await Bun.file('dist/' + file).text()

    if (/['"](?:@ui-sdk\/|(?:\.\.\/)+ui-sdk\/|onyxia\/ui-sdk)/.test(text)) {
      dependencies.push(file)
    }
  }

  expect(dependencies).toEqual([])
})

test('toast subscribers receive stable snapshots and can update and dismiss notifications', () => {
  const queue = createToaster<string>({ duration: 1200 })
  let changes = 0
  const unsubscribe = queue.subscribe(() => changes++)
  const id = queue.success('Saved')
  const first = queue.toasts()

  expect(queue.toasts()).toBe(first)
  queue.update(id, { title: 'Published' })
  expect(first[0].title).toBe('Saved')
  expect(queue.toasts()[0]).toMatchObject({ id, title: 'Published', duration: 1200 })
  queue.error('Upload failed')
  expect(queue.toasts()[0].priority).toBe('assertive')
  queue.dismiss(id)
  expect(queue.toasts()).toHaveLength(1)
  unsubscribe()
  queue.dismiss()
  expect(queue.toasts()).toHaveLength(0)
  expect(changes).toBe(4)
})

test('controls keep presentation styling in the app', async () => {
  const systemSurfaces =
    /\b(?:AlertDialog|Dialog|Sheet|Popover|Menu|ContextMenu|Tooltip|Toast|Select)\b/

  for await (const file of new Bun.Glob('controls/**/*.js').scan('dist')) {
    const source = await Bun.file('dist/' + file).text()

    for (const match of source.matchAll(/import\s*\{([^}]+)\}\s*from ['"]one\/ui['"]/g)) {
      expect(match[1], file).not.toMatch(systemSurfaces)
    }
  }
})

test('toast type changes recompute only implicit defaults', () => {
  const queue = createToaster<string>({ duration: 1200 })
  const id = queue.loading('Saving')

  queue.update(id, { type: 'error' })
  expect(queue.toasts()[0]).toMatchObject({ duration: 1200, priority: 'assertive' })
  queue.update(id, { type: 'loading' })
  expect(queue.toasts()[0]).toMatchObject({ duration: Infinity, priority: 'polite' })
  queue.update(id, { duration: 300, priority: 'assertive' })
  queue.update(id, { type: 'success' })
  expect(queue.toasts()[0]).toMatchObject({ duration: 300, priority: 'assertive' })
})
