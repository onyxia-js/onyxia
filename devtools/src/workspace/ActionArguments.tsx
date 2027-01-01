import { type ReactNode, type Ref, type RefObject, useEffect, useId, useRef } from 'react'
import type { AppCommandInfo, AppCommandField } from 'onyxia/app-commands'
import { Switch } from 'onyxia/controls'
import { GrowingText } from '../ui/Editors.js'
import { Choice } from '../ui/Choice.js'
import { Icon } from '../ui/Icon.js'
import { cx } from 'onyxia/cx'
import styles from '../ui/devtools.module.css'
import {
  actionFields,
  argumentPath,
  valueTypes,
  type ValueType,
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
  const added = useRef<Argument | null>(null)

  return (
    <>
      {actionFields(action).map(([name, field], index) => (
        <Field
          key={name}
          first={index === 0}
          added={added}
          name={name}
          path={argumentPath(name)}
          field={field}
          draft={Object.hasOwn(input, name) ? input[name] : newArgument(field)}
          change={(value) => setInput({ ...input, [name]: value })}
          disabled={pending || !action.availability.ready}
          error={error}
        />
      ))}
      {children}
    </>
  )
}

type FieldProps = {
  first?: boolean
  name: string
  path: string
  field?: AppCommandField
  draft: Argument
  disabled: boolean
  error?: FieldIssue
  change(value: Argument): void
  added: RefObject<Argument | null>
  remove?(): void
}

function rangeHint(min?: number, max?: number, unit = '') {
  const suffix = (count: number) => (unit ? ' ' + unit + (count === 1 ? '' : 's') : '')

  if (max === undefined && min !== undefined) {
    return 'At least ' + min + suffix(min)
  }

  if (max === undefined) {
    return
  }

  if (min === undefined) {
    return 'Up to ' + max + suffix(max)
  }

  if (min === max) {
    return 'Exactly ' + min + suffix(min)
  }

  return min + '–' + max + suffix(max)
}

function fieldHint(field?: AppCommandField) {
  if (!field || field.enum) {
    return
  }

  if (field.type === 'array') {
    return rangeHint(field.minItems, field.maxItems, 'item')
  }

  if (field.type === 'string') {
    if (field.minLength === 1 && field.maxLength === undefined && field.default === undefined) {
      return
    }

    return rangeHint(field.minLength, field.maxLength, 'character')
  }

  return rangeHint(field.minimum, field.maximum)
}

// A fixed object has no editor of its own. Its first field can itself be a group.
function firstEditor(value: Argument, field?: AppCommandField): Argument {
  if (value.kind === 'group' && field?.fields) {
    const first = Object.entries(value.fields)[0]

    if (first) {
      return firstEditor(first[1], field.fields[first[0]])
    }
  }

  if (value.kind === 'list' && value.items.length) {
    return firstEditor(value.items[0], field?.items)
  }

  return value
}

function Field(props: FieldProps) {
  const { name, path, field, draft, disabled, error, change, remove, added } = props
  const invalid = error?.path === path
  const input = useRef<HTMLInputElement>(null)
  const text = useRef<HTMLTextAreaElement>(null)
  const hint =
    !field && draft.kind === 'text' ? (draft.numeric ? 'Number' : 'Text') : fieldHint(field)

  const id = useId()
  const required =
    !remove && (draft.kind === 'text' || draft.kind === 'choice') && !draft.hasDefault

  const describedBy =
    [hint && id + '-hint', field?.description && id + '-description', invalid && id + '-error']
      .filter(Boolean)
      .join(' ') || undefined

  const controlProps = {
    'aria-label': path,
    disabled,
    'aria-invalid': invalid,
    'aria-required': required,
    'aria-describedby': describedBy,
  }

  const row = useRef<HTMLDivElement>(null)
  const button = useRef<HTMLButtonElement>(null)
  const focusAfterRender = useRef(props.first && (draft.kind !== 'list' || !draft.items.length))

  // Removing from a full list brings Add back on the next render.
  useEffect(() => {
    if (focusAfterRender.current) {
      focusAfterRender.current = false

      const control = input.current ?? text.current ?? button.current

      control?.focus()
    }
  }, [draft])

  // An inserted field appears before the Add button in tab order. Only focus it
  // on insertion, so returning to a saved draft leaves focus alone.
  useEffect(() => {
    const inserted = added.current === draft

    if (!inserted && !invalid) {
      return
    }

    if (inserted) {
      added.current = null
    }

    const control = input.current ?? text.current ?? button.current

    control?.focus()

    const nested = draft.kind === 'list' || draft.kind === 'group'
    const target = nested ? (control ?? row.current) : row.current

    target?.scrollIntoView({ block: 'nearest' })
  }, [added, draft, invalid, error])

  return (
    <div ref={row} className={styles.field}>
      <div className={styles.inline}>
        <strong className={styles.fill}>{name}</strong>
        {hint && (
          <span id={id + '-hint'} className={styles.meta}>
            {hint}
          </span>
        )}
        {required && <span className={styles.meta}>Required</span>}
        {draft.kind === 'switch' && (
          <Switch
            ref={button}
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
      {field?.description && (
        <p id={id + '-description'} className={styles.meta}>
          {field.description}
        </p>
      )}
      {draft.kind === 'text' &&
        (draft.numeric ? (
          <input
            ref={input}
            className={styles.input}
            {...controlProps}
            value={draft.text ?? ''}
            inputMode="decimal"
            placeholder={field?.type === 'integer' ? 'Whole number' : 'Number'}
            onInput={(event) => change({ ...draft, text: event.currentTarget.value })}
          />
        ) : (
          <GrowingText
            ref={text}
            {...controlProps}
            value={draft.text ?? ''}
            onValueChange={(value) => change({ ...draft, text: value })}
          />
        ))}
      {draft.kind === 'choice' && (
        <Choice
          ref={button}
          label={path}
          disabled={disabled}
          invalid={invalid}
          required={required}
          describedBy={describedBy}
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
              first={props.first && index === 0}
              name={String(index + 1)}
              path={path + ' ' + (index + 1)}
              field={field?.items}
              draft={item}
              added={added}
              disabled={disabled}
              error={error}
              change={(value) =>
                change({ ...draft, items: draft.items.map((v, i) => (i === index ? value : v)) })
              }
              remove={() => {
                focusAfterRender.current = true
                change({ ...draft, items: draft.items.filter((_, i) => i !== index) })
              }}
            />
          ))}
          {draft.items.length < (field?.maxItems ?? Infinity) && (
            <AddItem
              path={path}
              kind={draft.nextType}
              setKind={(nextType) => change({ ...draft, nextType })}
              field={field?.items}
              buttonRef={button}
              describedBy={describedBy}
              disabled={disabled}
              add={(value) => {
                added.current = firstEditor(value, field?.items)
                change({ ...draft, items: [...draft.items, value] })
              }}
            />
          )}
        </div>
      )}
      {draft.kind === 'group' && (
        <div className={styles.argumentGroup}>
          {Object.entries(draft.fields).map(([key, item], index) => (
            <Field
              key={key}
              first={props.first && !!field?.fields && index === 0}
              name={key}
              path={argumentPath(key, path)}
              field={field?.fields?.[key]}
              draft={item}
              added={added}
              disabled={disabled}
              error={error}
              change={(value) => change({ ...draft, fields: { ...draft.fields, [key]: value } })}
              remove={
                field?.fields
                  ? undefined
                  : () => {
                      const fields = { ...draft.fields }

                      focusAfterRender.current = true
                      delete fields[key]
                      change({ ...draft, fields })
                    }
              }
            />
          ))}
          {!field?.fields && (
            <AddItem
              path={path}
              kind={draft.nextType}
              setKind={(nextType) => change({ ...draft, nextType })}
              property={{
                input,
                error: invalid ? error.message : undefined,
                name: draft.propertyName ?? '',
                exists: (key) => Object.hasOwn(draft.fields, key),
                edit: (propertyName) => change({ ...draft, propertyName }),
              }}
              disabled={disabled}
              add={(value, key) => {
                added.current = value
                change({
                  ...draft,
                  propertyName: undefined,
                  fields: { ...draft.fields, [key]: value },
                })
              }}
            />
          )}
        </div>
      )}
      {invalid && draft.kind !== 'group' && (
        <p id={id + '-error'} className={styles.error} role="alert">
          {error.message}
        </p>
      )}
    </div>
  )
}

// An unconstrained object or array needs an explicit type for each new value.
function AddItem({
  kind = 'Text',
  setKind,
  path,
  field,
  property,
  buttonRef,
  describedBy,
  disabled,
  add,
}: {
  path: string
  field?: AppCommandField
  kind?: ValueType
  setKind(value: ValueType): void
  buttonRef?: Ref<HTMLButtonElement>
  describedBy?: string
  property?: {
    input: Ref<HTMLInputElement>
    error?: string
    name: string
    exists(key: string): boolean
    edit(name: string): void
  }
  disabled: boolean
  add(value: Argument, key: string): void
}) {
  const key = property?.name.trim() ?? ''
  const duplicate = property?.exists(key)
  const issue = duplicate ? 'This name is already in use.' : property?.error
  const issueId = useId()
  const canAdd = !disabled && (!property || (key !== '' && !duplicate))

  function submit() {
    if (canAdd) {
      add(newArgument(field ?? { type: valueTypes[kind] }), key)
    }
  }

  return (
    <>
      {property && (
        <input
          className={styles.input}
          disabled={disabled}
          ref={property.input}
          aria-label={path + ' property name'}
          aria-invalid={Boolean(issue)}
          aria-describedby={issue ? issueId : undefined}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
              event.preventDefault()
              submit()
            }
          }}
          placeholder="Property name"
          value={property.name}
          onInput={(event) => property.edit(event.currentTarget.value)}
        />
      )}
      {issue && (
        <span id={issueId} className={styles.error} role="alert">
          {issue}
        </span>
      )}
      <div className={cx(styles.inline, styles.addArgument)}>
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
          disabled={!canAdd}
          ref={buttonRef}
          aria-describedby={describedBy}
          aria-label={'Add ' + path}
          onClick={submit}
        >
          <Icon name="plus" />
          {property ? 'Add property' : 'Add item'}
        </button>
      </div>
    </>
  )
}
