---
hype: 10
---

### Compose class names with `cx`

Use `cx` to combine CSS Module classes and conditional classes into a string for `className`.

```tsx
import { cx } from 'onyxia/cx'
import styles from './SaveButton.module.css'

function SaveButton({ pending }: { pending: boolean }) {
  return (
    <button className={cx(styles.button, pending && styles.pending)} disabled={pending}>
      Save
    </button>
  )
}
```

See the [class names usage guide](../src/cx/README.md).
