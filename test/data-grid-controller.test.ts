import { expect, test } from 'bun:test'
import { createElement, StrictMode } from 'react'
import { act, create } from 'react-test-renderer'
import { useDataGrid, type DataGridOptions, type GridController } from '../src/data-grid/model.ts'
import { snapshot, useSnapshot } from '../src/valtio/index.ts'

type Person = { name: string }
const options: DataGridOptions<Person> = {
  data: [{ name: 'Zoe' }, { name: 'Amy' }],
  columns: [{ accessorKey: 'name' }],
}

test('grid ownership, selective snapshots, controlled updates and cleanup', async () => {
  const realm = globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean }
  const previous = realm.IS_REACT_ACT_ENVIRONMENT

  realm.IS_REACT_ACT_ENVIRONMENT = true

  let owner = 0
  let sorts = 0
  let views = 0
  let current!: GridController<Person>
  let root: ReturnType<typeof create> | undefined

  function Sort({ grid }: { grid: GridController<Person> }) {
    sorts++

    const { sorting } = useSnapshot(grid.state$)

    return sorting[0]?.desc ? 'descending' : 'ascending'
  }

  function View({ grid }: { grid: GridController<Person> }) {
    views++
    useSnapshot(grid.state$)
    return grid.table.getRowModel().rows[0]?.original.name
  }

  function Owner({ input }: { input: DataGridOptions<Person> }) {
    owner++
    current = useDataGrid(input)
    return createElement(
      'div',
      null,
      createElement(Sort, { grid: current }),
      createElement(View, { grid: current }),
    )
  }

  const render = (input: DataGridOptions<Person>) =>
    createElement(StrictMode, null, createElement(Owner, { input }))

  try {
    await act(async () => {
      root = create(render(options))
    })

    const grid = current
    const initial = { owner, sorts, views }

    let scans = 0
    const selection = new Proxy<Record<string, true>>(
      { '0': true },
      {
        ownKeys(target) {
          scans++
          return Reflect.ownKeys(target)
        },
      },
    )

    await act(async () => {
      grid.table.setRowSelection(selection)
    })

    expect(owner).toBe(initial.owner)
    expect(sorts).toBe(initial.sorts)
    expect(views).toBeGreaterThan(initial.views)

    const selected = snapshot(grid.state$).rowSelection

    expect(selected['0']).toBe(true)
    expect(selected).toBe(selection)
    scans = 0

    await act(async () => {
      grid.table.setSorting([{ id: 'name', desc: false }])
    })

    expect(owner).toBe(initial.owner)
    expect(sorts).toBeGreaterThan(initial.sorts)
    expect(scans).toBe(0)
    expect(snapshot(grid.state$).rowSelection).toBe(selected)
    expect(root?.toJSON()).toMatchObject({ children: ['ascending', 'Amy'] })

    const input = { ...options, state: { sorting: [{ id: 'name', desc: true }] } }

    await act(async () => {
      root?.update(render(input))
    })

    expect(current).toBe(grid)
    expect(grid.state$.sorting[0].desc).toBe(true)
    expect(root?.toJSON()).toMatchObject({ children: ['descending', 'Zoe'] })

    await act(async () => {
      root?.unmount()
    })

    root = undefined
    grid.table.resetRowSelection()
    expect(grid.table.store.get().rowSelection['0']).toBeUndefined()
    expect(grid.state$.rowSelection['0']).toBe(true)
  } finally {
    await act(async () => {
      root?.unmount()
    })

    realm.IS_REACT_ACT_ENVIRONMENT = previous
  }
})
