---
hype: 70
---

### Rich-text editing on iOS, Android, and macOS

Use `onyxia/richtext` in a shared One route. The editor uses the same HTML format, selection positions, formatting, and undo behavior across web and native. Apps retain control of their toolbars and draft storage.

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

See the [Rich text usage guide](../src/richtext/README.md) for native styling and error handling.
