import { expect, test } from 'bun:test'
import { createRef, type Ref } from 'react'
import { act, create } from 'react-test-renderer'
import { createButton, createControl } from 'onyxia/pandacss'

test('React web JSX accepts SmoothCorners and checks Panda control variants', () => {
  const result = Bun.spawnSync([
    'node_modules/.bin/tsc',
    '--ignoreConfig',
    '--module',
    'preserve',
    '--target',
    'es2022',
    '--jsx',
    'react-jsx',
    '--customConditions',
    'web',
    '--strict',
    '--noEmit',
    '--skipLibCheck',
    'test/pandacss.types.tsx',
  ])

  expect(result.exitCode, result.stdout.toString() + result.stderr.toString()).toBe(0)
}, 30_000)

function Field({
  className,
  ref,
}: {
  ref?: Ref<HTMLInputElement>
  className?: string | ((focused: boolean) => string)
}) {
  return (
    <input ref={ref} className={typeof className === 'function' ? className(true) : className} />
  )
}

for (const kind of ['static', 'recipe']) {
  test(`${kind} bindings preserve classes, button defaults, unstyled and refs`, async () => {
    const calls: unknown[] = []
    const style =
      kind === 'static'
        ? 'base'
        : (variants?: { tone: string }) => {
            calls.push(variants)
            return variants?.tone ?? 'base'
          }

    const Button = createButton(style)
    const Input = createControl(Field, style)
    const ref = createRef<HTMLButtonElement>()
    const inputRef = createRef<HTMLInputElement>()
    const buttonNode = {}
    const inputNode = {}
    const variants = kind === 'recipe' ? { tone: 'quiet' } : undefined
    const base = variants?.tone ?? 'base'
    let tree!: ReturnType<typeof create>

    const realm = globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean }
    const previous = realm.IS_REACT_ACT_ENVIRONMENT

    realm.IS_REACT_ACT_ENVIRONMENT = true
    try {
      await act(() => {
        tree = create(
          <>
            <Button ref={ref} className="extra" />
            <Button type="submit" variants={variants} />
            <Button unstyled className="own" />
            <Input ref={inputRef} className="extra" />
            <Input variants={variants} className={(focused) => (focused ? 'focused' : 'idle')} />
          </>,
          { createNodeMock: ({ type }) => (type === 'button' ? buttonNode : inputNode) },
        )
      })

      const buttons = tree.root.findAllByType('button')

      expect(ref.current).toBe(buttonNode)
      expect(inputRef.current).toBe(inputNode)
      expect(buttons[0].props).toMatchObject({ type: 'button', className: 'base extra' })
      expect(buttons[1].props).toMatchObject({ type: 'submit', className: base })
      expect(buttons[2].props.className).toBe('own')

      const inputs = tree.root.findAllByType('input')

      expect(inputs.map((input) => input.props.className)).toEqual([
        'base extra',
        base + ' focused',
      ])

      expect(calls).toEqual(kind === 'recipe' ? [undefined, variants, undefined, variants] : [])
    } finally {
      await act(() => tree?.unmount())
      realm.IS_REACT_ACT_ENVIRONMENT = previous
    }
  })
}
