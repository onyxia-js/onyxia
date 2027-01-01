import { Collapsible as CollapsibleParts } from 'one/ui'
import type { ReactNode } from 'react'
import type { InspectValue } from '../protocol.js'
import styles from '../ui/devtools.module.css'
import { Icon } from '../ui/Icon.js'

export function InspectorSections({
  tweaks,
  props,
  styles: elementStyles,
  stylesOnly = false,
}: {
  tweaks?: ReactNode
  props?: Record<string, InspectValue>
  styles: ReactNode
  stylesOnly?: boolean
}) {
  return (
    <>
      {!stylesOnly && tweaks && (
        <section className={styles.inspectorSection}>
          <h2 className={styles.heading}>Tweaks</h2>
          {tweaks}
        </section>
      )}
      {!stylesOnly && props && Object.keys(props).length > 0 && (
        <section className={styles.inspectorSection}>
          <h2 className={styles.heading}>Props</h2>
          <InspectFields value={props} />
        </section>
      )}
      <section className={styles.inspectorSection}>
        <h2 className={styles.heading}>Styles</h2>
        {elementStyles}
      </section>
    </>
  )
}

function InspectFields({ value }: { value: Record<string, InspectValue> | InspectValue[] }) {
  return (
    <ul className={styles.inspectFields}>
      {Object.entries(value).map(([name, entry]) => (
        <li key={name}>
          <InspectField name={name} value={entry} />
        </li>
      ))}
    </ul>
  )
}

function InspectField({ name, value }: { name: string; value: InspectValue }) {
  const collection = value !== null && typeof value === 'object' ? value : undefined
  const size = collection && Object.keys(collection).length

  if (!collection || !size) {
    return (
      <div className={styles.inspectValue}>
        <span>{name}</span>
        <code>{JSON.stringify(value)}</code>
      </div>
    )
  }

  const summary = Array.isArray(value) ? `Array (${size})` : `Object (${size})`

  return (
    <CollapsibleParts.Root>
      <CollapsibleParts.Trigger className={styles.inspectDisclosure}>
        <Icon name="right" />
        <span>{name}</span>
        <code>{summary}</code>
      </CollapsibleParts.Trigger>
      <CollapsibleParts.Panel className={styles.inspectNested}>
        <InspectFields value={collection} />
      </CollapsibleParts.Panel>
    </CollapsibleParts.Root>
  )
}
