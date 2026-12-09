const png = Uint8Array.from(
  atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGPQzTsNAAIyAWclUgCDAAAAAElFTkSuQmCC'),
  (character) => character.charCodeAt(0),
)

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams
  const delay = params.has('after') ? 2200 : params.has('before') ? 1200 : 800
  await new Promise<void>((resolve) => setTimeout(() => resolve(), delay))
  if (params.has('broken')) {
    return new Response('Image unavailable', {
      status: 404,
      headers: { 'Cache-Control': 'no-store' },
    })
  }
  return new Response(png, {
    headers: { 'Content-Type': 'image/png', 'Cache-Control': 'public, max-age=60' },
  })
}
