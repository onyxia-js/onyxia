---
hype: 58
---

### Preserve native rich-text edits

[Native rich text](https://github.com/onyxia-js/onyxia/blob/main/src/richtext/README.md) now respects the cursor position when the same character appears on both sides of a formatting change. Typing into an empty list or quote stays in the first block. A multiline paste sends one completed document to `onChange`. Link commands return `false` when the selection cannot accept a link.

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
