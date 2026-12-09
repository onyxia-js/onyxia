import { constructFilterFn } from '@tanstack/table-core'

/** Matches boolean cell values exactly. An unset filter accepts every row. */
export const gridBooleanFilter = constructFilterFn({
  filter: (value, selected) =>
    typeof selected === 'boolean' && value === selected,
  autoRemove: (selected) => typeof selected !== 'boolean',
})
