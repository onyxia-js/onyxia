import { animation } from '../components/lottie-fixture'

export async function GET(request: Request) {
  if (new URL(request.url).searchParams.has('slow')) {
    await new Promise<void>((resolve) => setTimeout(() => resolve(), 500))
  }
  return Response.json(animation)
}
