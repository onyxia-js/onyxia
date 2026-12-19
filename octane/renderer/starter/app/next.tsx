import { useRouter } from '@onyxia-js/octane/router'
import { Draggable, ScrollRow, ScrollView } from '@onyxia-js/octane/interaction'

const stops = Array.from({ length: 32 }, (_, i) => 'Stop ' + (i + 1))

export default function Next() {
  const router = useRouter()

  return (
    <div>
      <button onClick={() => router.back()}>Back</button>
      <Draggable>Drag sideways</Draggable>
      <ScrollView>
        {stops.map((stop) => (
          <ScrollRow key={stop}>{stop}</ScrollRow>
        ))}
      </ScrollView>
    </div>
  )
}
