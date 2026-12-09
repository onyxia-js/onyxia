import { Editor } from '@tiptap/core'
import { TextSelection } from '@tiptap/pm/state'
import StarterKit from '@tiptap/starter-kit'
import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react'

import type {
  RichTextEditorHandle,
  RichTextEditorProps,
  RichTextFormat,
} from './contract.ts'

const formats = {
  bold: ['bold'],
  italic: ['italic'],
  underline: ['underline'],
  strikethrough: ['strike'],
  code: ['code'],
  paragraph: ['paragraph'],
  heading1: ['heading', { level: 1 }],
  heading2: ['heading', { level: 2 }],
  heading3: ['heading', { level: 3 }],
  blockquote: ['blockquote'],
  bulletList: ['bulletList'],
  orderedList: ['orderedList'],
  codeBlock: ['codeBlock'],
  link: ['link'],
} satisfies Record<RichTextFormat, [string, Record<string, unknown>?]>

function bind(editor: Editor): RichTextEditorHandle {
  const canEdit = () =>
    !editor.isDestroyed && editor.isEditable && !editor.view.composing

  const format = (command: () => boolean) => {
    if (!canEdit() || !command()) {
      return false
    }

    editor.commands.focus()
    return true
  }

  return {
    getHTML: () => editor.getHTML(),
    setHTML: (html) => canEdit() && editor.commands.setContent(html),
    getState: () => {
      const { anchor, head } = editor.state.selection
      const active = (Object.keys(formats) as RichTextFormat[]).filter(
        (name) => {
          const [node, attrs] = formats[name]

          return editor.isActive(node, attrs)
        },
      )

      return {
        selection: { anchor, head },
        active,
        focused: editor.isFocused,
        editable: editor.isEditable,
        canIndent: editor.isEditable && editor.can().sinkListItem('listItem'),
        canOutdent: editor.isEditable && editor.can().liftListItem('listItem'),
        canUndo: editor.isEditable && editor.can().undo(),
        canRedo: editor.isEditable && editor.can().redo(),
      }
    },
    setSelection: ({ anchor, head }) => {
      if (editor.isDestroyed || editor.view.composing) {
        return false
      }

      const { doc, tr } = editor.state
      const valid = (pos: number) =>
        Number.isInteger(pos) &&
        pos >= 0 &&
        pos <= doc.content.size &&
        doc.resolve(pos).parent.inlineContent

      if (!valid(anchor) || !valid(head)) {
        return false
      }

      editor.view.dispatch(
        tr.setSelection(TextSelection.create(doc, anchor, head)),
      )

      return true
    },
    apply: (name) =>
      format(() => {
        const { commands } = editor

        switch (name) {
          case 'bold':
            return commands.toggleBold()
          case 'italic':
            return commands.toggleItalic()
          case 'underline':
            return commands.toggleUnderline()
          case 'strikethrough':
            return commands.toggleStrike()
          case 'code':
            return commands.toggleCode()
          case 'paragraph':
            return commands.setParagraph()
          case 'heading1':
            return commands.toggleHeading({ level: 1 })
          case 'heading2':
            return commands.toggleHeading({ level: 2 })
          case 'heading3':
            return commands.toggleHeading({ level: 3 })
          case 'blockquote':
            return commands.toggleBlockquote()
          case 'bulletList':
            return commands.toggleBulletList()
          case 'orderedList':
            return commands.toggleOrderedList()
          case 'codeBlock':
            return commands.toggleCodeBlock()
        }
      }),
    linkTo: (url) =>
      format(
        () =>
          Boolean(url.trim()) &&
          editor
            .chain()
            .extendMarkRange('link')
            .setLink({ href: url.trim() })
            .run(),
      ),
    removeLink: () =>
      format(() => editor.chain().extendMarkRange('link').unsetLink().run()),
    indent: () => format(() => editor.commands.sinkListItem('listItem')),
    outdent: () => format(() => editor.commands.liftListItem('listItem')),
    undo: () => canEdit() && editor.commands.undo(),
    redo: () => canEdit() && editor.commands.redo(),
    focus: () => {
      if (!editor.isDestroyed) {
        editor.commands.focus()
      }
    },
    blur: () => {
      if (!editor.isDestroyed) {
        editor.commands.blur()
      }
    },
  }
}

/**
 * Mounts the headless browser editor in a React or One web app. The ref is populated after mounting.
 *
 * @featured
 */
export const RichTextEditor = forwardRef<
  RichTextEditorHandle,
  RichTextEditorProps
>(function RichTextEditor(props, ref) {
  const mount = useRef<HTMLElement | null>(null)
  const initialHTML = useRef(props.defaultHTML)
  const options = useRef(props)
  const [handle, setHandle] = useState<RichTextEditorHandle | null>(null)
  const engine = useRef<Editor | null>(null)
  const publish = useRef<(() => void) | null>(null)

  useImperativeHandle<RichTextEditorHandle | null, RichTextEditorHandle | null>(
    ref,
    () => handle,
    [handle],
  )

  useEffect(() => {
    options.current = props
  })

  useEffect(() => {
    if (!mount.current) {
      return
    }

    const { label, editable } = options.current
    const editor = new Editor({
      element: mount.current,
      content: initialHTML.current ?? '',
      editable: editable ?? true,
      extensions: [
        StarterKit.configure({
          heading: { levels: [1, 2, 3] },
          horizontalRule: false,
          trailingNode: false,
          link: { openOnClick: false },
        }),
      ],
      editorProps: {
        attributes: {
          class: 'onyxia-richtext-content',
          role: 'textbox',
          'aria-multiline': 'true',
          'aria-label': label,
          'aria-readonly': String(editable === false),
        },
      },
      onUpdate: ({ editor }) => options.current.onChange?.(editor.getHTML()),
    })

    const commands = bind(editor)
    let previous = ''
    const emit = () => {
      const dom = editor.view.dom

      if (editor.isEmpty) {
        if (!dom.hasAttribute('data-empty')) {
          dom.setAttribute('data-empty', '')
        }
      } else if (dom.hasAttribute('data-empty')) {
        dom.removeAttribute('data-empty')
      }

      const state = commands.getState()
      const key = JSON.stringify(state)

      if (key === previous) {
        return
      }

      previous = key
      options.current.onStateChange?.(state)
    }

    editor.on('transaction', emit).on('focus', emit).on('blur', emit)
    engine.current = editor
    publish.current = emit
    setHandle(commands)
    emit()
    return () => {
      engine.current = null
      publish.current = null
      editor.destroy()
    }
  }, [])

  useEffect(() => {
    const editor = engine.current

    if (!editor) {
      return
    }

    const editable = props.editable ?? true

    if (editor.isEditable !== editable) {
      editor.setEditable(editable, false)
    }

    editor.view.dom.setAttribute('aria-label', props.label)
    editor.view.dom.setAttribute('aria-readonly', String(!editable))

    const dom = editor.view.dom

    if (props.placeholder) {
      dom.setAttribute('data-placeholder', props.placeholder)
      dom.setAttribute('aria-placeholder', props.placeholder)
    } else {
      dom.removeAttribute('data-placeholder')
      dom.removeAttribute('aria-placeholder')
    }

    publish.current?.()
  }, [props.editable, props.label, props.placeholder])

  return <div ref={mount} className={props.className} />
})
