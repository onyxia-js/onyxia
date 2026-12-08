const png = Uint8Array.from(
  atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGPQzTsNAAIyAWclUgCDAAAAAElFTkSuQmCC'),
  (character) => character.charCodeAt(0),
)

export async function GET(request: Request) {
  await new Promise<void>((resolve) => setTimeout(() => resolve(), 800))
  if (new URL(request.url).searchParams.has('broken')) {
    return new Response('Image unavailable', { status: 404 })
  }
  return new Response(png, {
    headers: { 'Content-Type': 'image/png', 'Cache-Control': 'public, max-age=60' },
  })
}
