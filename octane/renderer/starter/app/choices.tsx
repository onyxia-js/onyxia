import { useState } from 'octane'
import { CheckboxList, ProgressBar, RadioList, SegmentedControl } from '@onyxia-js/octane/controls'
import { useRouter } from '@onyxia-js/octane/router'
import styles from './home.module.css'

const periods = [
  { value: 'Day', label: 'Day' },
  { value: 'Week', label: 'Week' },
  { value: 'Year', label: 'Year', disabled: true },
]

const channels = [
  { value: 'Email', label: 'Email' },
  { value: 'SMS', label: 'SMS' },
]

const topics = [
  { value: 'News', label: 'News' },
  { value: 'Events', label: 'Events' },
]

export default function Choices() {
  const router = useRouter()
  const [period, setPeriod] = useState('Day')
  const [channel, setChannel] = useState<string | null>('Email')
  const [selected, setSelected] = useState<string[]>([])
  const empty = selected.length === 0

  return (
    <div className={styles.screen}>
      <div className={styles.toolbar}>
        <button
          className={styles.back}
          onClick={() =>
            router.canGoBack() ? router.back() : router.navigate('/', { replace: true })
          }
        >
          Back
        </button>
        <button
          className={styles.action}
          aria-label="Reset topics"
          disabled={empty}
          style={{ opacity: empty ? 0.5 : 1 }}
          onClick={() => setSelected([])}
        >
          Reset topics
        </button>
      </div>
      <div className={styles.title}>04 / Choices</div>
      <SegmentedControl
        label="Period"
        options={periods}
        value={period}
        onValueChange={setPeriod}
        fill
      />
      <RadioList
        label="Delivery"
        options={channels}
        value={channel}
        onValueChange={setChannel}
        horizontal
      />
      <CheckboxList
        label="Topics"
        options={topics}
        value={selected}
        onValueChange={setSelected}
        horizontal
      />
      <ProgressBar
        label="Topics selected"
        value={selected.length}
        max={topics.length}
        showValue
        variant="success"
      />
      <div className={styles.summary}>
        {period +
          ' / ' +
          channel +
          ' / ' +
          selected.length +
          (selected.length === 1 ? ' topic' : ' topics')}
      </div>
    </div>
  )
}
