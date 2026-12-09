---
hype: 35
---

### Explain invalid page jumps

The grid explains the valid range when a page jump is out of bounds. Escape discards the draft. Apps can localize the message with `messages={{ invalidPage: formatPageRange }}`.

In a custom pager, call `const draft = useGridPageJumpDraft(paging)`, then use `draft.setText(text)` and `draft.jump()` for the same validation.
