import { useState } from 'octane'
import { Draggable, ScrollView, ScrollRow, VirtualList } from '@onyxia-js/octane/interaction'
import { useRouter } from '@onyxia-js/octane/router'
import styles from './home.module.css'

const rows = Array.from({ length: 10000 }, (_, index) => 'Station ' + (index + 1))
const key = (item: string) => item

export default function Motion() {
  const router = useRouter()
  const [status, setStatus] = useState('Ready')
  const [offset, setOffset] = useState(0)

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
      <div className={styles.title}>05 / Motion and lists</div>
      <div className={styles.summary}>{status + ' / Row ' + (Math.floor(offset / 52) + 1)}</div>
      <ScrollView>
        <Draggable
          onPress={() => setStatus('Tapped')}
          onDrag={() => setStatus('Dragging')}
          onReturn={() => setStatus('Returned')}
          returnDuration={240}
        >
          Tap or drag
        </Draggable>
        <ScrollRow>10,000 stations</ScrollRow>
        <VirtualList
          items={rows}
          height={208}
          itemKey={key}
          renderItem={key}
          onScroll={setOffset}
        />
        <ScrollRow>Outer list</ScrollRow>
        {rows.slice(0, 15).map((_, i) => (
          <ScrollRow key={i}>{'Line ' + (i + 1)}</ScrollRow>
        ))}
      </ScrollView>
    </div>
  )
}
