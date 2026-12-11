import type { PointerEvent as ReactPointerEvent } from 'react'
import * as React from 'react'
import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react'

import type { RichTextEditorHandle, RichTextEditorProps } from 'onyxia/richtext/contract.js'
import styles from './native-editor.module.css'
import { NativeRichTextModel, renderRichText } from 'onyxia/richtext/native-engine.js'

export default forwardRef<RichTextEditorHandle, RichTextEditorProps>(
  function NativeEditor(props, ref) {
    const options = useRef(props)

    options.current = props

    const [model] = useState(
      () =>
        new NativeRichTextModel(
          props.defaultHTML ?? '',
          props.editable ?? true,
        ),
    )

    const input = useRef<HTMLTextAreaElement | null>(null)
    const [revision, setRevision] = useState(0)
    const [compositionValue, setCompositionValue] = useState<string | null>(
      null,
    )

    const isComposing = useRef(false)
    const previousHTML = useRef(model.getHTML())
    const selectionAnchor = useRef<number | null>(null)

    useImperativeHandle(
      ref,
      () =>
        model.handle(
          () => input.current?.focus(),
          () => input.current?.blur(),
        ),
      [model],
    )

    useEffect(() => {
      const unsubscribe = model.subscribe(() => {
        setRevision((value) => value + 1)

        const html = model.getHTML()

        if (html !== previousHTML.current) {
          previousHTML.current = html
          options.current.onChange?.(html)
        }

        options.current.onStateChange?.(model.getState())
      })

      options.current.onStateChange?.(model.getState())
      return unsubscribe
    }, [model])

    useEffect(() => {
      model.setEditable(props.editable ?? true)
    }, [model, props.editable])

    useEffect(() => {
      const element = input.current

      if (!element || isComposing.current) {
        return
      }

      const { anchor, head } = model.state.selection
      const start = model.offsetAtPosition(Math.min(anchor, head))
      const end = model.offsetAtPosition(Math.max(anchor, head))
      const direction = anchor > head ? 'backward' : 'forward'

      if (
        element.selectionStart !== start ||
        element.selectionEnd !== end ||
        element.selectionDirection !== direction
      ) {
        element.setSelectionRange(start, end, direction)
      }
    }, [model, revision])

    function positionFromCharacter(character: Element, clientX: number) {
      const rect = character.getBoundingClientRect()

      if (rect.width === 0 || rect.height === 0) {
        return null
      }

      const from = Number(character.getAttribute('data-doc-from'))
      const to = Number(character.getAttribute('data-doc-to'))

      return clientX < rect.left + rect.width / 2 ? from : to
    }

    function positionAtPointer(event: ReactPointerEvent<HTMLDivElement>) {
      const target = event.target as Element | null
      const character = target?.closest('[data-doc-from][data-doc-to]')
      const directPosition = character
        ? positionFromCharacter(character, event.clientX)
        : null

      if (directPosition !== null) {
        return directPosition
      }

      const emptyBlocks = Array.from(
        event.currentTarget.querySelectorAll(
          '[data-doc-empty][data-doc-start]',
        ),
      )

      for (const block of emptyBlocks) {
        const rect = block.getBoundingClientRect()

        if (
          event.clientX >= rect.left &&
          event.clientX <= rect.right &&
          event.clientY >= rect.top &&
          event.clientY <= rect.bottom
        ) {
          return Number(block.getAttribute('data-doc-start'))
        }
      }

      const characters = Array.from(
        event.currentTarget.querySelectorAll('[data-doc-from][data-doc-to]'),
      )

      let closest: { distance: number; position: number } | null = null

      for (const character of characters) {
        const rect = character.getBoundingClientRect()
        const position = positionFromCharacter(character, event.clientX)

        if (position === null) {
          continue
        }

        const horizontalDistance = Math.max(
          rect.left - event.clientX,
          0,
          event.clientX - rect.right,
        )

        const verticalDistance = Math.max(
          rect.top - event.clientY,
          0,
          event.clientY - rect.bottom,
        )

        const distance = horizontalDistance ** 2 + verticalDistance ** 2

        if (!closest || distance < closest.distance) {
          closest = { distance, position }
        }
      }

      return closest?.position ?? model.positionAtOffset(0)
    }

    function onPointerDown(event: ReactPointerEvent<HTMLDivElement>) {
      if (event.button !== 0) {
        return
      }

      event.preventDefault()

      const position = positionAtPointer(event)

      selectionAnchor.current = position
      event.currentTarget.setPointerCapture(event.pointerId)
      input.current?.focus()
      model.setSelection({ anchor: position, head: position })
    }

    function onPointerMove(event: ReactPointerEvent<HTMLDivElement>) {
      if (selectionAnchor.current === null || event.buttons === 0) {
        return
      }

      const position = positionAtPointer(event)

      model.setSelection({ anchor: selectionAnchor.current, head: position })
    }

    function endPointerSelection() {
      selectionAnchor.current = null
    }

    function finishComposition(value: string) {
      if (!isComposing.current) {
        return
      }

      isComposing.current = false
      setCompositionValue(null)
      model.setComposing(false)
      model.replaceText(value)
    }

    function onKeyDown(event: React.KeyboardEvent<HTMLTextAreaElement>) {
      if (event.nativeEvent.isComposing || isComposing.current) {
        return
      }

      const key = event.key.toLowerCase()
      const modifier = event.metaKey || event.ctrlKey
      let handled = false

      if (event.key === 'Enter') {
        handled = model.enter()
      } else if (modifier && !event.altKey && key === 'z') {
        handled = event.shiftKey ? model.redo() : model.undo()
      } else if (modifier && !event.altKey && key === 'y') {
        handled = model.redo()
      } else if (modifier && event.altKey) {
        if (key === '1') {
          handled = model.apply('heading1')
        } else if (key === '2') {
          handled = model.apply('heading2')
        } else if (key === '3') {
          handled = model.apply('heading3')
        } else if (key === '0') {
          handled = model.apply('paragraph')
        } else if (key === 'c') {
          handled = model.apply('codeBlock')
        }
      } else if (modifier) {
        if (!event.shiftKey && key === 'b') {
          handled = model.apply('bold')
        } else if (!event.shiftKey && key === 'i') {
          handled = model.apply('italic')
        } else if (!event.shiftKey && key === 'u') {
          handled = model.apply('underline')
        } else if (!event.shiftKey && key === 'e') {
          handled = model.apply('code')
        } else if (event.shiftKey && key === 'x') {
          handled = model.apply('strikethrough')
        } else if (event.shiftKey && key === 'b') {
          handled = model.apply('blockquote')
        } else if (event.shiftKey && event.code === 'Digit7') {
          handled = model.apply('orderedList')
        } else if (event.shiftKey && event.code === 'Digit8') {
          handled = model.apply('bulletList')
        }
      }

      if (event.key === 'Tab') {
        handled = event.shiftKey ? model.outdent() : model.indent()
      }

      if (handled) {
        event.preventDefault()
      }
    }

    const { editable, label, placeholder, className } = props
    const classNames = className
      ? `${styles.editorSurface} ${className}`
      : styles.editorSurface

    return (
      <div
        className={classNames}
        data-focused={model.focused ? '' : undefined}
        data-readonly={editable === false ? '' : undefined}
      >
        <div
          className={styles.content}
          data-empty={model.state.doc.textContent.length === 0 ? '' : undefined}
          data-placeholder={placeholder}
          aria-hidden="true"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={endPointerSelection}
          onPointerCancel={endPointerSelection}
        >
          {renderRichText(
            model.state.doc,
            -1,
            model.state.selection,
            styles,
            React,
          )}
        </div>
        <textarea
          ref={input}
          className={styles.nativeInput}
          value={compositionValue ?? model.getText()}
          aria-label={label}
          aria-multiline="true"
          aria-readonly={editable === false}
          placeholder={placeholder}
          readOnly={editable === false}
          spellCheck
          onChange={(event) => {
            if (isComposing.current) {
              setCompositionValue(event.currentTarget.value)
              return
            }

            model.replaceText(event.currentTarget.value)
          }}
          onSelect={(event) => {
            if (isComposing.current) {
              return
            }

            const element = event.currentTarget
            const start = element.selectionStart ?? 0
            const end = element.selectionEnd ?? start
            const backwards = element.selectionDirection === 'backward'

            model.setSelection({
              anchor: model.positionAtOffset(backwards ? end : start),
              head: model.positionAtOffset(backwards ? start : end),
            })
          }}
          onKeyDown={onKeyDown}
          onCompositionStart={(event) => {
            isComposing.current = true
            setCompositionValue(event.currentTarget.value)
            model.setComposing(true)
          }}
          onCompositionEnd={(event) =>
            finishComposition(event.currentTarget.value)
          }
          onFocus={() => model.setFocused(true)}
          onBlur={(event) => {
            finishComposition(event.currentTarget.value)
            model.setFocused(false)
          }}
        />
      </div>
    )
  },
)
