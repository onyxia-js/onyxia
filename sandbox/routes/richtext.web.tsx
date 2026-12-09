import styles from './richtext.module.css'
import { useRef, useState } from 'react'
import { RichTextEditor, type RichTextEditorHandle, type RichTextState } from 'onyxia/richtext'

const initialHTML = '<p>Select a word and try <strong>formatting</strong> it.</p>'

export default function RichTextExample() {
  const editor = useRef<RichTextEditorHandle>(null)
  const [state, setState] = useState<RichTextState>()
  const [html, setHTML] = useState(initialHTML)
  const [editable, setEditable] = useState(true)
  const [url, setURL] = useState('')
  const [linkError, setLinkError] = useState(false)

  return (
    <main className={styles['richtext-example']}>
      <h1>Rich text</h1>
      <div role="group" aria-label="Formatting" className={styles['richtext-toolbar']}>
        {([
          ['bold', 'Bold'],
          ['italic', 'Italic'],
          ['heading2', 'Heading'],
          ['bulletList', 'Bulleted list'],
          ['orderedList', 'Numbered list'],
        ] as const).map(([format, label]) => (
          <button
            key={format}
            type="button"
            aria-pressed={state?.active.includes(format) ?? false}
            disabled={!state?.editable}
            onPointerDown={(event) => event.preventDefault()}
            onClick={() => editor.current?.apply(format)}
          >
            {label}
          </button>
        ))}
        <button type="button" disabled={!state?.canIndent} onPointerDown={(event) => event.preventDefault()} onClick={() => editor.current?.indent()}>Indent</button>
        <button type="button" disabled={!state?.canOutdent} onPointerDown={(event) => event.preventDefault()} onClick={() => editor.current?.outdent()}>Outdent</button>
        <button type="button" disabled={!state?.canUndo} onPointerDown={(event) => event.preventDefault()} onClick={() => editor.current?.undo()}>Undo</button>
        <button type="button" disabled={!state?.canRedo} onPointerDown={(event) => event.preventDefault()} onClick={() => editor.current?.redo()}>Redo</button>
      </div>
      <form className={styles['richtext-toolbar']} onSubmit={(event) => {
        event.preventDefault()
        setLinkError(!editor.current?.linkTo(url))
      }}>
        <input aria-label="Link URL" placeholder="https://example.com" value={url} onChange={(event) => setURL(event.currentTarget.value)} disabled={!editable} />
        <button disabled={!editable || !url.trim()}>Apply link</button>
        <button type="button" disabled={!editable || !state?.active.includes('link')} onClick={() => editor.current?.removeLink()}>Remove link</button>
        {linkError && <span role="status">Could not apply that link.</span>}
      </form>
      <label><input type="checkbox" checked={!editable} onChange={(event) => setEditable(!event.currentTarget.checked)} /> Read only</label>
      <RichTextEditor
        ref={editor}
        label="Document"
        className={styles['richtext-surface']}
        defaultHTML={html}
        placeholder="Start writing…"
        editable={editable}
        onChange={setHTML}
        onStateChange={setState}
      />
      <details>
        <summary>Document HTML</summary>
        <pre data-testid="document-html">{html}</pre>
      </details>
    </main>
  )
}
