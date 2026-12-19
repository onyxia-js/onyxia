import { useState } from 'octane'
import { CheckboxInput, Switch } from '@onyxia-js/octane/controls'
import { Link } from '@onyxia-js/octane/router'
import styles from './home.module.css'

export default function Home() {
  const [enabled, setEnabled] = useState(false)
  const [digest, setDigest] = useState(false)

  return (
    <div className={styles.settings}>
      <Switch label="Alerts" checked={enabled} onCheckedChange={setEnabled} />
      <CheckboxInput
        label="Daily digest"
        checked={digest}
        onChange={(event) => setDigest(event.currentTarget.checked)}
      />
      <Link href="/next">Next</Link>
    </div>
  )
}
