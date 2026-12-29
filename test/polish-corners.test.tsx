import { expect, test } from 'bun:test'
import { generatePath } from '@lisse/core/path'
import { act, create } from 'react-test-renderer'
import { TextInput } from 'onyxia/controls'
import { createButton } from 'onyxia/pandacss'
import { PolishProvider, Surface } from 'onyxia/polish'
import { SmoothCorners } from 'onyxia/smooth-corners'

test('rounded controls inherit the renderer, preserve refs and stop observing on opt-out', async () => {
  const realm = globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean }
  const previous = realm.IS_REACT_ACT_ENVIRONMENT

  realm.IS_REACT_ACT_ENVIRONMENT = true

  const original = globalThis.ResizeObserver
  const observers = new Set<ResizeObserverCallback>()

  globalThis.ResizeObserver = class {
    constructor(private callback: ResizeObserverCallback) {}
    observe() {
      observers.add(this.callback)
    }
    disconnect() {
      observers.delete(this.callback)
    }
    unobserve() {}
  }

  const corners = SmoothCorners.configure({ smoothing: 0.35, curve: 'squircle' })
  const Button = createButton(() => 'recipe')
  const buttonRef = { current: null }
  const node = {}
  const ref = { current: null }
  const tree = (enabled: boolean) => (
    <PolishProvider corners={corners}>
      <PolishProvider corners={enabled ? undefined : false}>
        <TextInput label="Search" ref={ref} disabled />
        <Button ref={buttonRef} />
        <Button style={{ borderRadius: 9 }} />
        <Button style={{ borderRadius: 999 }} />
        <Button style={{ clipPath: 'inset(2px)' }} />
        <Surface radius={11} smoothing={0.8}>
          Card
        </Surface>
        <Surface smooth={false}>Ordinary</Surface>
        <Surface clip={false}>Overflow</Surface>
      </PolishProvider>
    </PolishProvider>
  )

  let root!: ReturnType<typeof create>

  try {
    await act(() => {
      root = create(tree(true), { createNodeMock: () => node })
    })

    expect(observers.size).toBe(5)
    expect(buttonRef.current).toBe(node)
    expect(ref.current).toBe(node)

    const input = () => root.root.findByType('input').props

    expect(input().disabled).toBe(true)
    for (const width of [120, 160]) {
      await act(() => {
        for (const callback of observers) {
          callback(
            [{ borderBoxSize: [{ inlineSize: width, blockSize: 40 }] } as ResizeObserverEntry],
            {} as ResizeObserver,
          )
        }
      })

      expect(input().style.clipPath).toBe(
        `path("${generatePath(width, 40, { radius: 6, smoothing: 0.35 })}")`,
      )

      const [recipe, rounded, pill, custom] = root.root.findAllByType('button')

      expect(recipe.props.style.clipPath).toBe(input().style.clipPath)
      expect(rounded.props.style).toMatchObject({
        borderRadius: 9,
        clipPath: `path("${corners.path(width, 40, 9)}")`,
      })

      expect(pill.props.style).toEqual({ borderRadius: 999 })
      expect(custom.props.style.clipPath).toBe('inset(2px)')

      const card = root.root.findAllByType('div').find((el) => el.children.includes('Card'))

      expect(card?.props.style.clipPath).toBe(
        `path("${generatePath(width, 40, { radius: 11, smoothing: 0.8 })}")`,
      )
    }

    await act(() => root.update(tree(false)))
    expect(observers.size).toBe(0)
    expect(root.root.findAllByType('button')[0].props.style?.clipPath).toBeUndefined()
    expect(input().style?.clipPath).toBeUndefined()
    expect(ref.current).toBe(node)
  } finally {
    await act(() => root?.unmount())
    realm.IS_REACT_ACT_ENVIRONMENT = previous
    if (original) {
      globalThis.ResizeObserver = original
    } else {
      Reflect.deleteProperty(globalThis, 'ResizeObserver')
    }
  }

  expect(ref.current).toBeNull()
})

test('the shorthand uses the standalone curve and configuration is isolated', () => {
  const path = SmoothCorners.path(100, 40, 8)

  expect(path).toBe(generatePath(100, 40, { radius: 8 }))
  expect(SmoothCorners.configure({ curve: 'arc' }).path(100, 40, 8)).not.toBe(path)
  expect(SmoothCorners.path(100, 40, 8)).toBe(path)
})

test('sheet clipping preserves square bottom corners', () => {
  const corner = { radius: 9, smoothing: 0.4 }
  const renderer = SmoothCorners.configure({ smoothing: 0.4 })

  expect(renderer.path(320, 240, 9, true)).toBe(
    generatePath(320, 240, {
      topLeft: corner,
      topRight: corner,
      bottomLeft: 0,
      bottomRight: 0,
    }),
  )
})

test('ordinary controls and surfaces exclude the smoothing implementation', async () => {
  const build = await Bun.build({
    entrypoints: ['./dist/polish/index.js', './dist/controls/index.js'],
    external: ['one', 'react'],
    minify: true,
    metafile: true,
  })

  expect(build.success).toBe(true)
  expect(
    Object.keys(build.metafile!.inputs).filter((file) => /smooth-corners|@lisse/.test(file)),
  ).toEqual([])
})
