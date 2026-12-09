import { Accordion, CheckboxList, Collapsible, Field, RadioList, Switch } from 'onyxia/controls'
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
  const [accepted, setAccepted] = useState(false)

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
        <Field
          name="consent"
          label="Consent"
          description="Required to finish enrollment."
          invalid={!accepted}
          error={<span data-testid="field-error">Accept to continue</span>}
        >
          <Switch checked={accepted} onCheckedChange={setAccepted} data-testid="field-input" />
        </Field>
        <Collapsible trigger="Delivery details">
          <p data-testid="delivery-details">We send updates on Fridays.</p>
        </Collapsible>
        <Accordion
          label="Delivery FAQ"
          sections={[
            { value: 'schedule', title: 'Schedule', children: <p data-testid="faq-schedule">Updates arrive on Fridays.</p> },
            { value: 'channels', title: 'Supported channels', children: <p data-testid="faq-channels">Email and push.</p> },
          ]}
        />
      </div>
    </main>
  )
}
