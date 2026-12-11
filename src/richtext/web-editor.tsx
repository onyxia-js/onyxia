import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react'

import type { RichTextEditorHandle, RichTextEditorProps } from 'onyxia/richtext/contract.js'
import { mountEditor } from 'onyxia/richtext/engine.web.js'

type EditorSession = ReturnType<typeof mountEditor>

export const WebEditor = forwardRef<RichTextEditorHandle, RichTextEditorProps>(
  function WebEditor(props, ref) {
    const mount = useRef<HTMLElement | null>(null)
    const initialHTML = useRef(props.defaultHTML)
    const options = useRef(props)
    const [session, setSession] = useState<EditorSession | null>(null)

    useEffect(() => {
      options.current = props
    })

    useImperativeHandle<
      RichTextEditorHandle | null,
      RichTextEditorHandle | null
    >(ref, () => {
      if (!session) {
        return null
      }

      const { commands } = session

      return {
        ...commands,
        setHTML: async (html) => commands.setHTML(html),
        setSelection: async (selection) => commands.setSelection(selection),
        apply: async (format) => commands.apply(format),
        linkTo: async (url) => commands.linkTo(url),
        removeLink: async () => commands.removeLink(),
        indent: async () => commands.indent(),
        outdent: async () => commands.outdent(),
        undo: async () => commands.undo(),
        redo: async () => commands.redo(),
      }
    }, [session])

    useEffect(() => {
      if (!mount.current) {
        return
      }

      const session = mountEditor(
        mount.current,
        initialHTML.current ?? '',
        options.current,
        (html) => options.current.onChange?.(html),
        (state) => options.current.onStateChange?.(state),
      )

      setSession(session)
      return session.destroy
    }, [])

    const { editable, label, placeholder } = props

    useEffect(() => {
      session?.configure({ editable, label, placeholder })
    }, [session, editable, label, placeholder])

    return <div ref={mount} className={props.className} />
  },
)
