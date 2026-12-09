import { createPowerSearchConfig, PowerSearch, type PowerSearchFilter } from 'onyxia/power-search'
import { useState } from 'react'

const config = createPowerSearchConfig({
  fields: [
    {
      key: 'title',
      label: 'Title',
      operators: [
        { key: 'contains', label: 'contains', kind: 'text' },
        { key: 'empty', label: 'is empty', kind: 'none' },
        {
          key: 'custom',
          label: 'matches suggestion',
          kind: 'custom',
          isValid: (value) => typeof value === 'string',
          render: ({ setValue }) => (
            <button type="button" onClick={() => setTimeout(() => setValue('Stale'), 200)}>
              Load suggestion
            </button>
          ),
        },
      ],
    },
  ],
})

export default function PowerSearchFixture() {
  const [filters, setFilters] = useState<readonly PowerSearchFilter[]>([
    { id: 'scope', field: 'Project', operator: 'is', value: 'Onyxia', readOnly: true },
  ])

  return (
    <main>
      <PowerSearch config={config} filters={filters} onChange={setFilters} />
      <output data-testid="filter-values">{filters.map((filter) => String(filter.value)).join(', ')}</output>
    </main>
  )
}
