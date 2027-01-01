import { type ReactNode, useEffect, useRef, useState } from 'react'
import type { AppCommandInfo, AppCommandField } from 'onyxia/app-commands'
import { Switch } from 'onyxia/controls'
import { Choice } from '../ui/Choice.js'
import { Icon } from '../ui/Icon.js'
import { cx } from 'onyxia/cx'
import styles from '../ui/devtools.module.css'
import {
  actionFields,
  newArgument,
  type ArgumentsDraft,
  type Argument,
  type FieldIssue,
} from './action-input.js'

export function ActionArguments({
  action,
  input,
  setInput,
  pending,
  error,
  children,
}: {
  action: AppCommandInfo
  input: ArgumentsDraft
  setInput(value: ArgumentsDraft): void
  pending: boolean
  error?: FieldIssue
  children?: ReactNode
}) {
  return (
    <>
      {actionFields(action).map(([name, field]) => (
        <Field
          key={name}
          name={name}
          path={name}
          field={field}
          draft={Object.hasOwn(input, name) ? input[name] : newArgument(field)}
          change={(value) => setInput({ ...input, [name]: value })}
          disabled={pending || !action.availability.ready}
          error={error}
        />
      ))}
      {!action.availability.ready && <p>{action.availability.reason ?? 'Action unavailable.'}</p>}
      {children}
    </>
  )
}

type FieldProps = {
  name: string
  path: string
  field?: AppCommandField
  draft: Argument
  disabled: boolean
  error?: FieldIssue
  change(value: Argument): void
  remove?(): void
}

function Field(props: FieldProps) {
  const { name, path, field, draft, disabled, error, change, remove } = props
  const invalid = error?.path === path
  const row = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (invalid) {
      row.current?.scrollIntoView({ block: 'nearest' })
    }
  }, [invalid, error])

  return (
    <div ref={row} className={styles.field}>
      <div className={styles.inline}>
        <strong className={styles.fill}>{name}</strong>
        {field?.default === undefined &&
          (draft.kind === 'text' || draft.kind === 'choice') &&
          !remove && <span className={styles.meta}>Required</span>}
        {draft.kind === 'switch' && (
          <Switch
            size="small"
            aria-label={path}
            checked={draft.checked}
            disabled={disabled}
            onCheckedChange={(checked) => change({ ...draft, checked })}
          />
        )}
        {remove && (
          <button
            type="button"
            disabled={disabled}
            onClick={remove}
            className={cx(styles.button, styles.iconButton)}
            aria-label={'Remove ' + path}
          >
            <Icon name="minus" />
          </button>
        )}
      </div>
      {field?.description && <p className={styles.meta}>{field.description}</p>}
      {draft.kind === 'text' && (
        <input
          className={styles.input}
          aria-label={path}
          disabled={disabled}
          aria-invalid={invalid}
          value={draft.text ?? ''}
          inputMode={draft.numeric ? 'decimal' : 'text'}
          placeholder={
            field?.type === 'integer' ? 'Whole number' : draft.numeric ? 'Number' : undefined
          }
          onInput={(event) => change({ ...draft, text: event.currentTarget.value })}
        />
      )}
      {draft.kind === 'choice' && (
        <Choice
          label={path}
          disabled={disabled}
          options={draft.options}
          value={draft.value}
          onChange={(value) => change({ ...draft, value })}
        />
      )}
      {draft.kind === 'null' && <span className={styles.meta}>No value</span>}
      {draft.kind === 'list' && (
        <div className={styles.argumentGroup}>
          {draft.items.map((item, index) => (
            <Field
              key={index}
              name={String(index + 1)}
              path={path + ' ' + (index + 1)}
              field={field?.items}
              draft={item}
              disabled={disabled}
              error={error}
              change={(value) =>
                change({ ...draft, items: draft.items.map((v, i) => (i === index ? value : v)) })
              }
              remove={() => change({ ...draft, items: draft.items.filter((_, i) => i !== index) })}
            />
          ))}
          {draft.items.length < (field?.maxItems ?? Infinity) && (
            <AddItem
              path={path}
              field={field?.items}
              disabled={disabled}
              add={(value) => change({ ...draft, items: [...draft.items, value] })}
            />
          )}
        </div>
      )}
      {draft.kind === 'group' && (
        <div className={styles.argumentGroup}>
          {Object.entries(draft.fields).map(([key, item]) => (
            <Field
              key={key}
              name={key}
              path={path + '.' + key}
              field={field?.fields?.[key]}
              draft={item}
              disabled={disabled}
              error={error}
              change={(value) => change({ ...draft, fields: { ...draft.fields, [key]: value } })}
              remove={
                field?.fields
                  ? undefined
                  : () => {
                      const fields = { ...draft.fields }

                      delete fields[key]
                      change({ ...draft, fields })
                    }
              }
            />
          ))}
          {!field?.fields && (
            <AddItem
              path={path}
              property={{
                name: draft.propertyName ?? '',
                exists: (key) => Object.hasOwn(draft.fields, key),
                edit: (propertyName) => change({ ...draft, propertyName }),
              }}
              disabled={disabled}
              add={(value, key) =>
                change({ kind: 'group', fields: { ...draft.fields, [key]: value } })
              }
            />
          )}
        </div>
      )}
      {invalid && (
        <p className={styles.error} role="alert">
          {error.message}
        </p>
      )}
    </div>
  )
}

const valueTypes = {
  Text: 'string',
  Number: 'number',
  Switch: 'boolean',
  Group: 'object',
  List: 'array',
} as const

type ValueType = keyof typeof valueTypes

// An unconstrained object or array needs an explicit type for each new value.
function AddItem({
  path,
  field,
  property,
  disabled,
  add,
}: {
  path: string
  field?: AppCommandField
  property?: { name: string; exists(key: string): boolean; edit(name: string): void }
  disabled: boolean
  add(value: Argument, key: string): void
}) {
  const [kind, setKind] = useState<ValueType>('Text')
  const key = property?.name.trim() ?? ''
  const duplicate = property?.exists(key)

  return (
    <>
      {property && (
        <input
          className={styles.input}
          disabled={disabled}
          aria-label={path + ' property name'}
          placeholder="Property name"
          value={property.name}
          onInput={(event) => property.edit(event.currentTarget.value)}
        />
      )}
      {duplicate && <span className={styles.error}>This name is already in use.</span>}
      {!field && (
        <Choice<ValueType>
          label={path + ' type'}
          disabled={disabled}
          options={Object.keys(valueTypes) as ValueType[]}
          value={kind}
          onChange={setKind}
        />
      )}
      <button
        type="button"
        className={styles.button}
        disabled={disabled || Boolean(property && (!key || duplicate))}
        aria-label={'Add ' + path}
        onClick={() => {
          add(newArgument(field ?? { type: valueTypes[kind] }), key)
        }}
      >
        <Icon name="plus" />
        {property ? 'Add property' : 'Add item'}
      </button>
    </>
  )
}
