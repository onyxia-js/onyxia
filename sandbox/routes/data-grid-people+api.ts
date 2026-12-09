import { people } from '../components/grid-people'

export function GET(request: Request) {
  const params = new URL(request.url).searchParams
  const page = Number(params.get('page') ?? 0)
  const size = Number(params.get('size') ?? 10)
  if (!Number.isSafeInteger(page) || page < 0 || page > people.length || ![10, 25, 50].includes(size)) {
    return new Response('Invalid pagination', { status: 400 })
  }

  const query = (params.get('query') ?? '').trim().toLowerCase()
  const matching = people.filter((person) => person.name.toLowerCase().includes(query))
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
      rows,
      nextCursor: start + rows.length < matching.length ? rows.at(-1)?.id ?? null : null,
    })
  }

  return Response.json({
    rows: matching.slice(page * size, (page + 1) * size),
    rowCount: matching.length,
  })
}
