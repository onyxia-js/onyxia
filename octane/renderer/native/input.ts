import {
  defineUniversalComponent,
  universalPlan,
  universalValue,
  useRef,
  useState,
  useImperativeHandle,
} from 'octane/universal/native'

import type { View } from './driver'
import { useEvents } from './interaction'

type EditorHandle = { readonly value: string; focus(): void; blur(): void }

export const editorHandles = new WeakMap<View, EditorHandle>()

const inputPlan = (type: string) =>
  universalPlan('one', {
    kind: 'host',
    type,
    bindings: [
      ['ref', 0],
      ['field', 1],
    ],
  })

const single = inputPlan('editor')
const multiple = inputPlan('textarea')
function editor(plan, props) {
  const [inner, setInner] = useState(props.defaultValue ?? '', 3)
  const target = useRef<View | null>(null, 4)
  const ref = useEvents(
    {
      onFocus: props.onFocus,
      onBlur: props.onBlur,
      onValueChange(next: string) {
        if (props.value === undefined) {
          setInner(next)
        }

        props.onValueChange?.(next)
      },
    },
    target,
  )

  useImperativeHandle(
    props.ref ?? null,
    () => {
      const handle = () => (target.current ? editorHandles.get(target.current) : undefined)

      return {
        get value() {
          return handle()?.value ?? ''
        },
        focus() {
          handle()?.focus()
        },
        blur() {
          handle()?.blur()
        },
      }
    },
    [],
    5,
  )

  const {
    id,
    label,
    placeholder,
    type,
    disabled,
    readOnly,
    autoFocus,
    maxLength,
    inputMode,
    enterKeyHint,
    autoComplete,
    autoCorrect,
    autoCapitalize,
    spellCheck,
    rows,
  } = props

  return universalValue(plan, [
    ref,
    {
      id,
      'aria-label': props['aria-label'] ?? (typeof label === 'string' ? label : placeholder),
      type,
      placeholder,
      disabled,
      readOnly,
      autoFocus,
      maxLength,
      inputMode,
      enterKeyHint,
      autoComplete,
      autoCorrect,
      autoCapitalize,
      spellCheck,
      rows,
      value: props.value ?? inner,
    },
  ])
}

export const TextInput = defineUniversalComponent('one', (props) => editor(single, props))
export const TextArea = defineUniversalComponent('one', (props) => editor(multiple, props))
