---
hype: 90
---

### Headless rich-text editing on web

Use `RichTextEditor` to edit and save HTML in React and One web apps. The editor exposes formatting commands and state for your own toolbar, such as a Bold button that reflects the current selection.

```tsx
import { useRef, useState } from "react";
import {
  RichTextEditor,
  type RichTextEditorHandle,
  type RichTextState,
} from "onyxia/richtext";

function ArticleEditor({ saveDraft }: { saveDraft: (html: string) => void }) {
  const editor = useRef<RichTextEditorHandle>(null);
  const [state, setState] = useState<RichTextState>();

  return (
    <>
      <button
        type="button"
        aria-pressed={state?.active.includes("bold") ?? false}
        onPointerDown={(event) => event.preventDefault()}
        onClick={() => editor.current?.apply("bold")}
      >
        Bold
      </button>
      <RichTextEditor
        ref={editor}
        label="Article body"
        defaultHTML="<p>Start here</p>"
        onChange={saveDraft}
        onStateChange={setState}
      />
    </>
  );
}
```

See the [rich-text usage guide](https://github.com/onyxia-js/onyxia/blob/main/src/richtext/README.md) for links, undo and redo, and styling.
