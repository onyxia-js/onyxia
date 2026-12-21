import { expect, test } from 'bun:test'
import { asSchema } from 'ai'
import { isValidElement } from 'react'
import { defineRegistry, JSONUIProvider, Renderer } from '@json-render/react'
import { renderToStaticMarkup } from 'react-dom/server'
import { registerAppCommand } from 'onyxia/app-commands'
import { commandTool } from 'onyxia/app-commands/ai-sdk'
import { createOnyxiaCatalog, onyxiaCatalog, onyxiaComponents } from 'onyxia/json-render/catalog'
import { z } from 'zod'
import { createOnyxiaRegistry, onyxiaRegistry, onyxiaViews } from 'onyxia/json-render'

test('tools expose only the selected command and retain validation and defaults', async () => {
  expect(() => commandTool('unknown.command')).toThrow()

  const command = registerAppCommand({
    id: 'test.calculate',
    title: 'Calculate',
    input: {
      fields: {
        count: { type: 'integer', default: 3 },
        point: { type: 'object', fields: { x: { type: 'number', minimum: 0 } } },
      },
    },
    result: { fields: { count: { type: 'integer' } } },
    run: ({ count }) => ({ count }),
  })

  try {
    const tool = commandTool('test.calculate')

    expect(tool.needsApproval).toBe(true)
    expect(commandTool('test.calculate', { needsApproval: false }).needsApproval).toBe(false)

    const schema = asSchema(tool.inputSchema)

    expect(await schema.jsonSchema).toMatchObject({
      required: ['point'],
      additionalProperties: false,
      properties: { point: { required: ['x'], properties: { x: { minimum: 0 } } } },
    })

    expect(await schema.validate!({ point: { x: -1 } })).toMatchObject({ success: false })

    const options = { toolCallId: 'a', messages: [] }

    expect(await tool.execute!({ point: { x: 1 } }, options)).toEqual({ count: 3 })
    await expect(tool.execute!({ point: { x: -1 } }, options)).rejects.toThrow()
    command.dispose()
    await expect(tool.execute!({ point: { x: 1 } }, options)).rejects.toThrow()
  } finally {
    command.dispose()
  }
})

test('catalog accepts bindings and rejects malformed resolved props', () => {
  const spec = {
    root: 'toggle',
    elements: {
      toggle: {
        type: 'Switch',
        props: { label: 'Show totals', checked: { $bindState: '/show' } },
        children: [],
      },
    },
  }

  expect(onyxiaCatalog.validate(spec).success).toBe(true)
  expect(onyxiaCatalog.prompt()).toContain('DataGrid')
  expect(onyxiaViews.Chart({ props: {} } as never)).toBeNull()
  expect(onyxiaViews.DataGrid({ props: {} } as never)).toBeNull()
})

test('catalog prompts and validates bounded chart props', () => {
  const props = {
    accessibilityLabel: 'Monthly sales',
    type: 'bar',
    width: 280,
    height: 180,
    data: [{ x: 'Jan', y: 12 }],
  }

  const spec = {
    root: 'chart',
    elements: { chart: { type: 'Chart', props, children: [] } },
  }

  expect(onyxiaCatalog.prompt()).toContain('"bar"')
  expect(onyxiaCatalog.validate(spec).success).toBe(true)
  expect(onyxiaCatalog.jsonSchema()).toBeDefined()
  expect(
    onyxiaCatalog.validate({
      ...spec,
      elements: { chart: { ...spec.elements.chart, props: { ...props, width: 79 } } },
    }).success,
  ).toBe(false)
})

test('app catalogs can extend the built-in Zod prop schemas', () => {
  const props = onyxiaComponents.Stack.props.extend({ title: z.string() })

  expect(props.safeParse({ gap: 12, title: 'Summary' }).success).toBe(true)
  expect(props.safeParse({ gap: 12 }).success).toBe(false)
})

test('renders generated children through the json-render registry', () => {
  const spec = {
    root: 'stack',
    elements: {
      stack: { type: 'Stack', props: { gap: 8 }, children: ['chart', 'grid', 'toggle'] },
      grid: {
        type: 'DataGrid',
        props: { label: 'Orders', height: 180, headers: ['Name'], rows: [['Book']] },
        children: [],
      },
      toggle: {
        type: 'Switch',
        props: { label: 'Alerts', checked: { $bindState: '/show' } },
        children: [],
      },
      chart: {
        type: 'Chart',
        props: {
          type: 'bar',
          accessibilityLabel: 'Revenue',
          width: 240,
          height: 120,
          data: [{ x: 'May', y: 1 }],
        },
        children: [],
      },
    },
  }

  expect(onyxiaCatalog.validate(spec).success).toBe(true)

  // React DOM cannot mount One host controls. Inspect the elements passed to One.
  expect(Object.keys(onyxiaRegistry)).toEqual(Object.keys(onyxiaViews))

  const { registry } = defineRegistry(onyxiaCatalog, {
    components: {
      ...onyxiaViews,
      Switch(ctx) {
        const element = onyxiaViews.Switch(ctx)

        if (!isValidElement<{ checked: boolean; disabled: boolean; label: string }>(element)) {
          throw new Error('Expected Switch')
        }

        expect(element.props.checked).toBe(true)
        expect(element.props.disabled).toBe(false)
        return element.props.label
      },
      DataGrid(ctx) {
        const element = onyxiaViews.DataGrid(ctx)

        if (!isValidElement<{ options: { data: string[][] }; label: string }>(element)) {
          throw new Error('Expected grid')
        }

        expect(element.props.options.data).toEqual([['Book']])
        return element.props.label
      },
    },
  })

  const html = renderToStaticMarkup(
    <JSONUIProvider initialState={{ show: true }} registry={registry}>
      <Renderer registry={registry} spec={spec} />
    </JSONUIProvider>,
  )

  expect(html).toContain('Revenue')
  expect(html).toContain('Alerts')
  expect(html).toContain('Orders')
})

test('variant names constrain prompts and rendering while classes stay app-owned', () => {
  const variants = {
    Stack: { card: 'app-card', inset: 'app-inset' },
    Chart: { compact: 'app-chart' },
  }

  const catalog = createOnyxiaCatalog(variants)
  const registry = createOnyxiaRegistry({ classNames: { Stack: 'app-base' }, variants })
  const spec = (variant?: string) => ({
    root: 'stack',
    elements: {
      stack: { type: 'Stack', props: { gap: 12, variant, className: 'injected' }, children: [] },
    },
  })

  const render = (variant?: string) =>
    renderToStaticMarkup(
      <JSONUIProvider registry={registry}>
        <Renderer registry={registry} spec={spec(variant)} />
      </JSONUIProvider>,
    )

  expect(catalog.prompt()).toContain('inset')
  expect(catalog.prompt()).not.toContain('app-inset')
  expect(catalog.validate(spec('card')).success).toBe(true)
  expect(catalog.validate(spec('compact')).success).toBe(false)
  expect(render('card')).toContain('class="app-base app-card"')
  expect(render()).toContain('class="app-base"')
  expect(render('inset')).not.toContain('injected')
  expect(render('toString')).toBe('')
})
