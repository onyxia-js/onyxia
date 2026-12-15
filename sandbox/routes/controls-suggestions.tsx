import { Tokenizer, Typeahead } from 'onyxia/controls'
import { useState } from 'react'
import styles from '../components/ControlsFixture.module.css'

const choices = [
  { value: 'inbox', label: 'Inbox' },
  { value: 'archive', label: 'Archive', disabled: true },
  { value: 'later', label: 'Later' },
]

export default function SuggestionsFixture() {
  const [suggestion, setSuggestion] = useState('')

  return (
    <main className={styles.controlsFixture}>
      <div className={styles.controlsFixtureStack}>
        <Typeahead
          label="Find mailbox"
          options={choices}
          onValueChange={(option) => setSuggestion(option?.value ?? '')}
        />
        <output data-testid="suggestion-value">{suggestion}</output>
        <Tokenizer label="Pinned mailboxes" options={choices} minQueryLength={0} />
      </div>
    </main>
  )
}
