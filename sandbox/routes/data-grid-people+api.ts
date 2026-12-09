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

  return Response.json({
    rows: matching.slice(page * size, (page + 1) * size),
    rowCount: matching.length,
  })
}
