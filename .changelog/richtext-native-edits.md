---
hype: 58
---

### Preserve native rich-text edits

[Native rich text](../src/richtext/README.md) keeps the selected formatting boundary when identical characters repeat. Typing into an empty list or quote stays in the first block. A multiline paste sends one completed document to `onChange`. Link commands return `false` when the selection cannot accept a link.

```tsx
import { useRef } from 'react'
import { RichTextEditor, type RichTextEditorHandle } from 'onyxia/richtext'

function Note({ save }: { save: (html: string) => void }) {
  const editor = useRef<RichTextEditorHandle>(null)
  async function link() {
    if (await editor.current?.linkTo('https://example.org') === false) {
      console.log('Choose text that supports links.')
    }
  }
  return (
    <section>
      <RichTextEditor label="Note" ref={editor} onChange={save} />
      <button onClick={link}>Add link</button>
    </section>
  )
}
```
