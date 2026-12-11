import { isISODate } from '@ui-sdk/core/date'
import {
  Calendar,
  DateRangeInput,
  NumberInput,
  Select,
  Switch,
  TextInput,
} from 'onyxia/controls/index.js'

import {
  type PowerSearchEditorContext,
  type PowerSearchOperator,
  type PowerSearchValue,
  rangeOf,
} from 'onyxia/power-search/types.js'

export function initialOperand(
  operator: PowerSearchOperator,
): PowerSearchValue {
  switch (operator.kind) {
    case 'boolean':
      return false
    case 'choice':
      return operator.multiple ? [] : null
    case 'custom':
      return operator.defaultValue ?? null
    default:
      return null
  }
}

function validDate(value: string, min?: string, max?: string) {
  return isISODate(value) && (!min || value >= min) && (!max || value <= max)
}

export function validOperand(
  operator: PowerSearchOperator,
  value: PowerSearchValue,
): boolean {
  switch (operator.kind) {
    case 'none':
      return value === null
    case 'text':
      return typeof value === 'string' && value.trim().length > 0
    case 'number':
      return (
        typeof value === 'number' &&
        Number.isFinite(value) &&
        (operator.min === undefined || value >= operator.min) &&
        (operator.max === undefined || value <= operator.max)
      )
    case 'boolean':
      return typeof value === 'boolean'
    case 'choice': {
      const enabled = new Set(
        operator.options
          .filter((option) => !option.disabled)
          .map((option) => option.value),
      )

      return operator.multiple
        ? Array.isArray(value) &&
            value.length > 0 &&
            value.every((entry) => enabled.has(entry))
        : typeof value === 'string' && enabled.has(value)
    }
    case 'date':
      return (
        typeof value === 'string' &&
        validDate(value, operator.min, operator.max)
      )
    case 'date-range': {
      const range = rangeOf(value)

      return Boolean(
        range &&
          range.start <= range.end &&
          validDate(range.start, operator.min, operator.max) &&
          validDate(range.end, operator.min, operator.max),
      )
    }
    case 'custom':
      return operator.isValid(value)
  }
}

export function OperandEditor({
  operator,
  value,
  setValue,
}: PowerSearchEditorContext & { operator: PowerSearchOperator }) {
  switch (operator.kind) {
    case 'none':
      return null
    case 'text':
      return (
        <TextInput
          label="Value"
          value={typeof value === 'string' ? value : ''}
          onValueChange={setValue}
        />
      )
    case 'number':
      return (
        <NumberInput
          label="Value"
          value={typeof value === 'number' ? value : null}
          min={operator.min}
          max={operator.max}
          onValueChange={setValue}
        />
      )
    case 'boolean':
      return (
        <Switch
          label="Value"
          checked={value === true}
          onCheckedChange={setValue}
        />
      )
    case 'choice':
      return operator.multiple ? (
        <Select
          label="Value"
          multiple
          searchable
          options={operator.options}
          value={
            Array.isArray(value)
              ? value.filter(
                  (entry): entry is string => typeof entry === 'string',
                )
              : []
          }
          onValueChange={setValue}
        />
      ) : (
        <Select
          label="Value"
          searchable
          options={operator.options}
          value={typeof value === 'string' ? value : null}
          onValueChange={setValue}
        />
      )
    case 'date':
      return (
        <Calendar
          label="Value"
          min={operator.min}
          max={operator.max}
          value={typeof value === 'string' && isISODate(value) ? value : null}
          onValueChange={setValue}
        />
      )
    case 'date-range':
      return (
        <DateRangeInput
          label="Value"
          min={operator.min}
          max={operator.max}
          presets={operator.presets}
          value={rangeOf(value)}
          onValueChange={(range) => setValue(range ? { ...range } : null)}
        />
      )
    case 'custom':
      return operator.render({ value, setValue })
  }
}
