import { DataGrid, getGridColumnSort, type DataGridMessages, type DataGridOptions } from 'onyxia/data-grid'
import { useRef } from 'react'
import { people, type Person } from '../components/grid-people'

const options: DataGridOptions<Person> = {
  data: people.slice(0, 40),
  columns: [{ accessorKey: 'name', header: 'Nombre', size: 180 }],
  getRowId: (row) => row.id,
}
const messages: Partial<DataGridMessages> = {
  search: 'Buscar personas',
  filter: () => 'Filtrar por nombre',
  sorted: (direction) => direction === 'asc' ? ' (ascendente)' : ' (descendente)',
  selected: (count) => `${count} seleccionadas`,
  clearSelection: 'Borrar selección',
  selectPage: 'Seleccionar página actual',
  selectRow: (row) => `Seleccionar ${row}`,
  empty: 'Sin resultados',
  noMatches: 'No hay coincidencias',
  previousPage: 'Anterior',
  nextPage: 'Siguiente',
  page: (page) => `Página ${page}`,
  rowsPerPage: 'Filas por página',
}

export default function LocalizedGridExample() {
  const searchRef = useRef<HTMLInputElement>(null)

  return (
    <main lang="es" style={{ padding: 12, paddingTop: 'calc(12px + env(safe-area-inset-top))' }}>
      <h1 id="people-grid-title">Personas</h1>
      <p id="people-grid-instructions">Use los filtros para buscar personas por nombre.</p>
      <DataGrid
        id="people-grid"
        aria-labelledby="people-grid-title"
        aria-describedby="people-grid-instructions"
        label="Personas"
        options={options}
        messages={messages}
        selection
        renderPagination={(paging) => (
          <div>
            <button type="button" disabled={!paging.canPrevious} onClick={paging.previous}>Anterior</button>
            <span role="status" data-testid="data-grid-page">Página {paging.page}</span>
            <button type="button" disabled={!paging.canNext} onClick={paging.next}>Siguiente</button>
          </div>
        )}
        renderSearch={({ search, setSearch }) => (
          <label>
            Buscar personas
            <input ref={searchRef} aria-label="Buscar personas" value={String(search ?? '')} onChange={(event) => setSearch(event.currentTarget.value)} />
          </label>
        )}
        renderClearFilters={(clear) => (
          <button type="button" onClick={() => {
            clear()
            searchRef.current?.focus()
          }}>Limpiar filtros</button>
        )}
        renderSortControls={(table) => {
          const sort = getGridColumnSort(table, 'name')
          return sort && (
            <button type="button" aria-pressed={sort.direction === 'desc'} onClick={() => sort.setDirection('desc')}>
              Ordenar por nombre descendente
            </button>
          )
        }}
        columnFilters
        getRowLabel={(row) => row.original.name}
      />
    </main>
  )
}
