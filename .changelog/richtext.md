---
hype: 90
---

### Headless rich-text editing on web

Edit and save HTML in React and One web apps. Build a custom toolbar using formatting commands and selection state.

```tsx
import { RichTextEditor } from "onyxia/richtext";

<RichTextEditor
  label="Article body"
  defaultHTML="<p>Start here</p>"
  onChange={(html) => saveDraft(html)}
/>;
```

See the [richtext usage guide](https://github.com/onyxia-js/onyxia/blob/main/src/richtext/README.md).
