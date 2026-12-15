import { expect, test } from 'bun:test'
import { createToaster } from '../src/controls/toaster'

test('only the optional adapter imports UI SDK in published code and types', async () => {
  const dependencies: string[] = []

  for await (const file of new Bun.Glob('**/*.{js,d.ts}').scan('dist')) {
    if (file.startsWith('ui-sdk/')) {
      continue
    }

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
