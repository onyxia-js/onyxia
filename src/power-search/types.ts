import type { ReactNode } from 'react'
import type { CalendarRange } from 'onyxia/controls/calendar.js'
import type { DateRangePreset } from 'onyxia/controls/date-range.js'
import type { ControlOption } from 'onyxia/controls/select.js'

/** Serializable value attached to one filter. */
export type PowerSearchValue =
  | null
  | boolean
  | string
  | number
  | readonly PowerSearchValue[]
  | { readonly [key: string]: PowerSearchValue }

/** Current operand and setter passed to a custom editor. */
export type PowerSearchEditorContext = {
  /** Draft value, which may be empty. */
  value: PowerSearchValue
  /** Replaces the draft value. */
  setValue: (value: PowerSearchValue) => void
}

type OperatorBase = {
  /** Stable operator key used in the resulting filter. */
  key: string
  /** User-facing operator name. */
  label: string
  /** Replaces built-in value formatting on the filter token. */
  formatValue?: (value: PowerSearchValue) => string
}

/** An operator and the editor used to collect its operand. */
export type PowerSearchOperator = OperatorBase &
  (
    | { kind: 'none' | 'text' | 'boolean' }
    | {
        kind: 'number'
        /** Optional lower bound of a numeric operand. */
        min?: number
        /** Optional upper bound of a numeric operand. */
        max?: number
      }
    | {
        kind: 'choice'
        /** Selectable choice values. */
        options: readonly ControlOption[]
        /** Accepts a list of selected values. */
        multiple?: boolean
      }
    | {
        kind: 'date'
        /** Earliest allowed date in YYYY-MM-DD format. */
        min?: string
        /** Latest allowed date in YYYY-MM-DD format. */
        max?: string
      }
    | {
        kind: 'date-range'
        /** Earliest allowed date in YYYY-MM-DD format. */
        min?: string
        /** Latest allowed date in YYYY-MM-DD format. */
        max?: string
        /** Named ranges offered by the calendar. */
        presets?: readonly DateRangePreset[]
      }
    | {
        kind: 'custom'
        /** Value used when the custom editor first opens. */
        defaultValue?: PowerSearchValue
        /** Returns true when the custom editor is ready to apply. */
        isValid: (value: PowerSearchValue) => boolean
        /** Renders an app-specific operand editor. */
        render: (context: PowerSearchEditorContext) => ReactNode
      }
  )

/** Available operators for one searchable field. */
export type PowerSearchField = {
  /** Stable field key used in the resulting filter. */
  key: string
  /** User-facing name shown in the field chooser. */
  label: string
  /** Optional help shown when picking the field. */
  description?: string
  /** Operators available in order. */
  operators: readonly PowerSearchOperator[]
  /** Operator initially selected when adding a filter. */
  defaultOperator?: string
}

/** One committed field, operator, and value. */
export type PowerSearchFilter = {
  /** Stable identity for rendering and updating this filter. */
  id: string
  /** Key of the configured field. */
  field: string
  /** Key of the configured operator. */
  operator: string
  /** Operand evaluated by the app or backend. */
  value: PowerSearchValue
  /** Allows display but prevents user edits and removal. */
  readOnly?: boolean
}

/** Describes the user's edit to the filter collection. */
export type PowerSearchChange =
  | {
      /** Individual filter operation. */
      type: 'add' | 'edit' | 'remove'
      /** Filter added, replaced, or removed by the operation. */
      filter: PowerSearchFilter
    }
  | {
      /** Removes all editable filters. */
      type: 'clear'
    }

/** A catalog of fields and operators for a structured search. */
export type PowerSearchConfig = {
  /** Fields offered in the searchable picker. */
  fields: readonly PowerSearchField[]
}

/**
 * Preserves literal field and operator keys when declaring a catalog.
 *
 * @featured
 */
export function createPowerSearchConfig<const Config extends PowerSearchConfig>(
  config: Config,
): Config {
  return config
}

export function rangeOf(value: PowerSearchValue): CalendarRange | null {
  if (
    value !== null &&
    typeof value === 'object' &&
    'start' in value &&
    'end' in value &&
    typeof value.start === 'string' &&
    typeof value.end === 'string'
  ) {
    return { start: value.start, end: value.end }
  }

  return null
}
