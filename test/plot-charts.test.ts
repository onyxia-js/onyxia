import { expect, test } from 'bun:test'
import { computePlotScene, hitTestPlot } from '../src/charts/plot-scene.ts'
import type { PlotChartProps } from '../src/charts/types.ts'

const base = { width: 300, accessibilityLabel: 'Test plot' }

test('line and area keep gaps and preserve each input index', () => {
  const series = [
    {
      name: 'Daily',
      values: [
        { x: new Date('2025-01-01'), y: 1 },
        { x: new Date('2025-01-02'), y: null },
        { x: new Date('2025-01-03'), y: 3 },
        { x: new Date('2025-01-04'), y: 2 },
      ],
    },
  ]

  for (const type of ['line', 'area'] as const) {
    const scene = computePlotScene({ ...base, type, series }, 300, 180)

    expect(scene?.points.map(({ hit }) => hit.index)).toEqual([0, 2, 3])
    expect(
      scene?.paths.every(({ d }) => (d.match(/M/g) ?? []).length === 2),
    ).toBe(true)

    if (!scene) {
      throw new Error('Expected plot')
    }

    const point = scene.points[1]

    expect(hitTestPlot(scene, type, point.x, point.y)?.hit).toEqual({
      series: 0,
      index: 2,
      x: new Date('2025-01-03'),
      y: 3,
    })
  }
})

test('scatter keeps numeric spacing and rejects points away from a mark', () => {
  const props: PlotChartProps = {
    ...base,
    type: 'scatter',
    series: [
      {
        name: 'Latency',
        values: [
          { x: 0, y: 2 },
          { x: 1, y: 2 },
          { x: 10, y: 2 },
        ],
      },
    ],
  }

  const scene = computePlotScene(props, 300, 180)

  if (!scene) {
    throw new Error('Expected plot')
  }

  expect(scene.points[1].x - scene.points[0].x).toBeCloseTo(
    (scene.points[2].x - scene.points[0].x) / 10,
  )

  expect(
    hitTestPlot(scene, 'scatter', scene.points[1].x, scene.points[1].y)?.hit
      .index,
  ).toBe(1)

  expect(
    hitTestPlot(scene, 'scatter', scene.points[1].x, scene.plot.y),
  ).toBeNull()
})

test('donut omits non-positive slices and rejects the hole', () => {
  const scene = computePlotScene(
    {
      ...base,
      type: 'pie',
      innerRadiusRatio: 0.5,
      series: [
        {
          name: 'Spend',
          values: [
            { x: 'Low', y: 0 },
            { x: 'Mid', y: 1 },
            { x: 'High', y: 3 },
          ],
        },
      ],
    },
    300,
    180,
  )

  if (!scene) {
    throw new Error('Expected plot')
  }

  const { plot } = scene

  expect(scene.paths).toHaveLength(2)
  expect(
    hitTestPlot(
      scene,
      'pie',
      plot.x + plot.width / 2,
      plot.y + plot.height / 2,
    ),
  ).toBeNull()

  for (const { x, y, hit } of scene.points) {
    expect(hitTestPlot(scene, 'pie', x, y)?.hit).toEqual(hit)
  }
})

test('category ticks retain the original coordinate types and numeric gaps break paths', () => {
  const formatted: unknown[] = []
  const categorical = computePlotScene(
    {
      ...base,
      type: 'line',
      xScale: 'category',
      xAxis: {
        format: (x) => {
          formatted.push(x)
          return String(x)
        },
      },
      series: [
        {
          name: 'Mixed labels',
          values: [
            { x: '1', y: 3 },
            { x: 1, y: 4 },
          ],
        },
      ],
    },
    300,
    180,
  )

  expect(formatted).toEqual(['1', 1])
  expect(categorical?.points[0].x).toBeLessThan(categorical?.points[1].x ?? 0)

  const numeric = computePlotScene(
    {
      ...base,
      type: 'line',
      series: [
        {
          name: 'Sample',
          values: [
            { x: 0, y: 3 },
            { x: 2, y: null },
            { x: 4, y: 4 },
          ],
        },
      ],
    },
    300,
    180,
  )

  expect(numeric?.points.map(({ hit }) => hit.index)).toEqual([0, 2])
  expect(numeric?.paths[0].d.match(/M/g)).toHaveLength(2)
  expect(
    computePlotScene({ ...base, type: 'line', series: [] }, Number.NaN, 180),
  ).toBeNull()
})
