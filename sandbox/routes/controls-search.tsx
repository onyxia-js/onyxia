import { Calendar, CheckboxInput, ColorPicker, DateRangeInput, InputRating, Meter, PinInput, Tokenizer, Typeahead } from 'onyxia/controls'
import { useState } from 'react'
import styles from '../components/ControlsFixture.module.css'

const choices = [
  { value: 'inbox', label: 'Inbox' },
  { value: 'archive', label: 'Archive', disabled: true },
  { value: 'later', label: 'Later' },
]

export default function SearchControlsFixture() {
  const [suggestion, setSuggestion] = useState('')
  const [calendar, setCalendar] = useState('')
  const [stay, setStay] = useState('')
  const [code, setCode] = useState('')
  const [rating, setRating] = useState<number | null>(null)
  const [color, setColor] = useState('#114477')
  const [subscribed, setSubscribed] = useState(false)

  return (
    <main className={styles.fixture}>
      <div className={styles.stack}>
        <Typeahead
          label="Find mailbox"
          options={choices}
          onValueChange={(option) => setSuggestion(option?.value ?? '')}
        />
        <output data-testid="suggestion-value">{suggestion}</output>
        <Tokenizer label="Pinned mailboxes" options={choices} minQueryLength={0} />
        <Calendar
          label="Schedule"
          mode="range"
          initialMonth="2026-11-01"
          locale="en-US"
          onValueChange={({ start, end }) => setCalendar(`${start} to ${end}`)}
        />
        <output data-testid="calendar-value">{calendar}</output>
        <DateRangeInput
          label="Stay dates"
          initialMonth="2026-12-01"
          locale="en-US"
          min="2026-12-01"
          max="2026-12-31"
          presets={[
            { label: 'Holiday weekend', value: { start: '2026-12-24', end: '2026-12-27' } },
            { label: 'Outside December', value: { start: '2027-01-01', end: '2027-01-02' } },
          ]}
          onValueChange={(range) => setStay(range ? `${range.start} to ${range.end}` : 'empty')}
        />
        <output data-testid="stay-value">{stay}</output>
        <PinInput label="Verification code" length={4} onComplete={setCode} />
        <output data-testid="completed-code">{code}</output>
        <InputRating label="Experience" step={0.5} deselectable onValueChange={setRating} />
        <output data-testid="rating-value">{rating ?? 'Unrated'}</output>
        <ColorPicker
          label="Brand color"
          value={color}
          onValueChange={setColor}
          showAlpha
          presets={[{ label: 'Ocean blue', value: '#0088cc' }]}
        />
        <output data-testid="color-value">{color}</output>
        <Meter label="Storage used" value={6} max={10} showValue />
        <CheckboxInput label="Product updates" checked={subscribed} onChange={(event) => setSubscribed(event.currentTarget.checked)} />
        <output data-testid="checkbox-value">{subscribed ? 'Subscribed' : 'Unsubscribed'}</output>
      </div>
    </main>
  )
}
