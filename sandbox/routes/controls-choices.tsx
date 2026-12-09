import { CheckboxList, RadioList } from 'onyxia/controls'
import { useState } from 'react'
import styles from '../components/ControlsFixture.module.css'

const channels = [
  { value: 'email', label: 'Email', description: 'Send an email.' },
  { value: 'push', label: 'Push notifications' },
  { value: 'sms', label: 'SMS', disabled: true },
]

export default function ChoicesFixture() {
  const [enabled, setEnabled] = useState(['email'])
  const [primary, setPrimary] = useState('')

  return (
    <main className={styles.fixture}>
      <div className={styles.stack}>
        <CheckboxList
          label="Channels"
          options={channels}
          value={enabled}
          onValueChange={setEnabled}
          hasDividers
        />
        <output data-testid="enabled-channels">{enabled.join(', ')}</output>
        <RadioList label="Primary channel" options={channels} onValueChange={setPrimary} />
        <output data-testid="primary-channel">{primary}</output>
      </div>
    </main>
  )
}
