---
hype: 70
---

### Tiptap-compatible rich-text editing on native One hosts

Use `onyxia/richtext` in a shared One route. Native editing uses Tiptap's built-in StarterKit schema and ProseMirror transactions and history, rendered with One HTML and native text input. It shares HTML, selection positions, built-in formatting, and undo behavior with web. Apps retain control of their toolbars and draft storage. Native paste is plain text; Tiptap input rules, paste rules, automatic link detection, and custom extension plugins are not run yet. The WebView-only `nativeCSS` and `onError` props are removed; style all hosts through `className` and app CSS.

Commands that previously returned a boolean now return a promise, including on the web. Await the result before checking whether an edit succeeded.

```tsx
import { useRef } from 'react'
import { RichTextEditor, type RichTextEditorHandle } from 'onyxia/richtext'

function DraftEditor({ saveDraft }: { saveDraft: (html: string) => void }) {
  const editor = useRef<RichTextEditorHandle>(null)

  return (
    <>
      <button type="button" onClick={async () => {
        if (await editor.current?.apply('bold')) {
          console.log('Bold applied')
        }
      }}>Bold</button>
      <RichTextEditor ref={editor} label="Draft" onChange={saveDraft} />
    </>
  )
}
```

See the [Rich text usage guide](../src/richtext/README.md) for native styling and supported editing behavior.

#### Limitations

- Native paste is plain text. Native editing does not run Tiptap input or paste rules, automatic link detection, or custom extension plugins.
- Native editing supports the built-in StarterKit schema; app-owned toolbars and draft storage remain the caller's responsibility.
