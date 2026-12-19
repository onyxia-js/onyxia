import { useState } from 'octane'
import { CheckboxInput, Switch } from '@onyxia-js/octane/controls'
import { Link } from '@onyxia-js/octane/router'
import styles from './home.module.css'

export default function Home() {
  const [enabled, setEnabled] = useState(false)
  const [digest, setDigest] = useState(false)
  const count = Number(enabled) + Number(digest)

  return (
    <div className={styles.screen}>
      <div className={styles.eyebrow}>ONYXIA / OCTANE</div>
      <div className={styles.title}>Component showcase</div>
      <div className={styles.caption}>01 / Switch and checkbox</div>
      <div className={styles.panel}>
        <Switch label="Alerts" checked={enabled} onCheckedChange={setEnabled} />
        <CheckboxInput
          label="Daily digest"
          checked={digest}
          onChange={(event) => setDigest(event.currentTarget.checked)}
        />
      </div>
      <div className={styles.summary} style={{ backgroundColor: count ? '#b6f0df' : '#e1e8f2' }}>
        {count + ' of 2 enabled'}
      </div>
      <div className={styles.caption}>More examples</div>
      <Link href="/edit" className={styles.action}>
        02 / Text editing
      </Link>
      <Link href="/next" className={styles.action}>
        03 / Drag, filter and scroll
      </Link>
      <Link href="/choices" className={styles.action}>
        04 / Choices
      </Link>
      <Link href="/motion" className={styles.action}>
        05 / Motion and lists
      </Link>
      <Link href="/gallery" className={styles.action}>
        06 / Gallery
      </Link>
      <Link href="/media" className={styles.action}>
        07 / Media
      </Link>
    </div>
  )
}
