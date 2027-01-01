import { Icon } from '@onyxia-js/devtools/ui'
import styles from './SaveButton.module.css'

export function SaveButton({
  children,
  disabled,
  variant,
  onSave,
}: {
  children: string
  disabled: boolean
  variant: 'primary' | 'secondary'
  onSave: () => void
}) {
  return (
    <button
      type="button"
      className={styles.button}
      data-variant={variant}
      disabled={disabled}
      onClick={onSave}
    >
      <Icon name="save" size={16} />
      <span>{children}</span>
    </button>
  )
}
