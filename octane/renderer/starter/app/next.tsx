import { useState } from 'octane'
import { TextInput } from '@onyxia-js/octane/controls'
import { useRouter } from '@onyxia-js/octane/router'
import { Draggable, ScrollRow, ScrollView } from '@onyxia-js/octane/interaction'
import styles from './home.module.css'

const stops = Array.from({ length: 32 }, (_, i) => 'Stop ' + (i + 1))

export default function Next() {
  const router = useRouter()
  const [query, setQuery] = useState('')
  const visible = stops.filter((stop) => stop.toLowerCase().includes(query.trim().toLowerCase()))

  return (
    <div className={styles.screen}>
      <button
        className={styles.back}
        onClick={() =>
          router.canGoBack() ? router.back() : router.navigate('/', { replace: true })
        }
      >
        Back
      </button>
      <div className={styles.title}>03 / Drag, filter and scroll</div>
      <Draggable>Drag sideways</Draggable>
      <TextInput
        aria-label="Filter stops"
        placeholder="Filter stops"
        value={query}
        onValueChange={setQuery}
        autoCorrect="off"
      />
      <div className={styles.caption}>{visible.length + ' of 32 stops'}</div>
      <ScrollView>
        {!visible.length && <ScrollRow>No matching stops</ScrollRow>}
        {visible.map((stop) => (
          <ScrollRow key={stop}>{stop}</ScrollRow>
        ))}
      </ScrollView>
    </div>
  )
}
