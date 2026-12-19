import { useState } from 'octane'
import { TextArea, TextInput } from '@onyxia-js/octane/controls'
import { useRouter } from '@onyxia-js/octane/router'
import styles from './home.module.css'

export default function Edit() {
  const router = useRouter()
  const [title, setTitle] = useState('')
  const [note, setNote] = useState('')

  const lines = note ? note.split('\n').length : 0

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
          onClick={() => {
            setTitle('')
            setNote('')
          }}
        >
          Clear fields
        </button>
      </div>
      <div className={styles.title}>02 / Text editing</div>
      <div className={styles.caption}>TextInput</div>
      <TextInput
        aria-label="Title"
        placeholder="Title"
        value={title}
        onValueChange={setTitle}
        autoCorrect="off"
      />
      <div className={styles.caption}>TextArea</div>
      <TextArea
        aria-label="Notes"
        placeholder="Notes"
        value={note}
        onValueChange={setNote}
        rows={4}
        autoCorrect="off"
      />
      <div className={styles.summary}>
        {(title || 'Untitled') + ' / ' + lines + (lines === 1 ? ' line' : ' lines')}
      </div>
    </div>
  )
}
