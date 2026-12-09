---
hype: 45
---

### Detect unsaved grid cell edits

Read `editor.dirty` to tell whether the active draft differs from its starting value. When starting with pasted text, call `editor.begin(draft, { baseline: originalValue })`.
