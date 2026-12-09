import { constructFilterFn, type RowData } from '@tanstack/table-core'
import type {
  DataGridColumnFilter,
  GridColumnFacets,
  GridFacetValue,
} from './index.tsx'

function isFacetValue(value: unknown): value is GridFacetValue {
  return (
    value === null ||
    typeof value === 'string' ||
    typeof value === 'number' ||
    typeof value === 'boolean'
  )
}

function readSelection(value: unknown) {
  return new Set(Array.isArray(value) ? value.filter(isFacetValue) : [])
}

/** Filters scalar cells against any of the selected facet values. */
export const gridFacetFilter = constructFilterFn({
  filter: (value, selected) =>
    !Array.isArray(selected) ||
    selected.length === 0 ||
    selected.includes(value),
  autoRemove: (selected) => !Array.isArray(selected) || selected.length === 0,
})

/** Reads facet counts without applying the column's own filter to those counts. */
export function getGridColumnFacets<T extends RowData>(
  filter: DataGridColumnFilter<T>,
  counts: ReadonlyMap<unknown, number> = filter.column.getFacetedUniqueValues(),
): GridColumnFacets {
  const selected = readSelection(filter.value)
  const values = new Set([...counts.keys()].filter(isFacetValue))

  for (const value of selected) {
    values.add(value)
  }

  const options = [...values].map((value) => ({
    value,
    count: counts.get(value) ?? 0,
    selected: selected.has(value),
  }))

  function setSelectedMany(
    values: readonly GridFacetValue[],
    checked: boolean,
  ) {
    if (values.length === 0) {
      return
    }

    filter.setValue((current: unknown) => {
      const next = readSelection(current)

      for (const value of values) {
        if (checked) {
          next.add(value)
        } else {
          next.delete(value)
        }
      }

      return next.size > 0 ? [...next] : undefined
    })
  }

  return {
    options,
    search(query, label = ({ value }) => String(value ?? 'Blank')) {
      const term = query.trim().toLowerCase()

      return term
        ? options.filter((option) => label(option).toLowerCase().includes(term))
        : options
    },
    setSelected(value, checked) {
      setSelectedMany([value], checked)
    },
    setSelectedMany,
  }
}
