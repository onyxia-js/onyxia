import { useRouter } from '@onyxia-js/octane/router'

export default function Next() {
  const router = useRouter()

  return <button onClick={() => router.back()}>Back</button>
}
