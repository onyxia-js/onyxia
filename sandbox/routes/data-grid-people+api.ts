import { createGridTable, streamGridCsv } from 'onyxia/data-grid'
import { people } from '../components/grid-people'

export function GET(request: Request) {
  const params = new URL(request.url).searchParams
  const page = Number(params.get('page') ?? 0)
  const size = Number(params.get('size') ?? 10)
  const offset = page * size
  if (!Number.isSafeInteger(page) || page < 0 || ![10, 25, 50].includes(size) || !Number.isSafeInteger(offset)) {
    return new Response('Invalid pagination', { status: 400 })
  }

  const { searched, matching } = matchPeople(params)
  const facets = params.get('facets') === 'team' ? { teamCounts: countTeams(searched) } : {}

  if (params.get('sort') === 'desc') matching.reverse()

  if (params.get('mode') === 'cursor') {
    const after = params.get('after')
    const previous = after === null ? -1 : matching.findIndex((person) => person.id === after)
    if (after !== null && previous < 0) {
      return new Response('Invalid cursor', { status: 400 })
    }

    const start = previous + 1
    const rows = matching.slice(start, start + size)
    return Response.json({
      ...facets,
      rows,
      rowIndexOffset: start,
      nextCursor: start + rows.length < matching.length ? rows.at(-1)?.id ?? null : null,
    })
  }

  return Response.json({
    ...facets,
    rows: matching.slice(offset, offset + size),
    rowCount: matching.length,
    rowIndexOffset: offset,
  })
}


export async function POST(request: Request) {
  const params = new URL(request.url).searchParams
  const body = await request.json().catch(() => null) as { selectedIds?: unknown; excludedIds?: unknown } | null

  const explicit = body !== null && Object.hasOwn(body, 'selectedIds')
  const items = explicit ? body?.selectedIds : body?.excludedIds
  if (!Array.isArray(items) || !items.every((id) => typeof id === 'string') ||
      (explicit && body && Object.hasOwn(body, 'excludedIds'))) {
    return new Response('Invalid selection', { status: 400 })
  }

  const ids = new Set<string>(items)
  const selected = explicit
    ? people.filter(({ id }) => ids.has(id))
    : matchPeople(params).matching.filter(({ id }) => !ids.has(id))

  if (params.get('format') === 'csv') {
    if (params.get('sort') === 'desc') selected.reverse()
    const table = createGridTable({
      data: selected,
      columns: [
        { accessorKey: 'name', header: 'Name' },
        { accessorKey: 'team', header: 'Team' },
      ],
    })
    return new Response(streamGridCsv(table), {
      headers: { 'Content-Type': 'text/csv; charset=utf-8' },
    })
  }

  if (!explicit) return Response.json({ count: selected.length })

  const available = new Set(selected.map(({ id }) => id))
  const missingIds = [...ids].filter((id) => !available.has(id))
  return Response.json({ count: selected.length, missingCount: missingIds.length, missingIds })
}

function matchPeople(params: URLSearchParams) {
  const query = (params.get('query') ?? '').trim().toLowerCase()
  const searched = people.filter((person) => person.name.toLowerCase().includes(query))
  const teams = new Set(params.getAll('team'))
  const matching = teams.size ? searched.filter((person) => teams.has(person.team)) : searched
  return { searched, matching }
}

function countTeams(people: readonly { team: string }[]) {
  const counts = new Map<string, number>()
  for (const { team } of people) counts.set(team, (counts.get(team) ?? 0) + 1)
  return [...counts]
}
