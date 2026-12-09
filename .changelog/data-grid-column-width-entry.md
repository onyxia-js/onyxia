---
hype: 35
---

### Enter exact grid column widths

The settings panel accepts widths in pixels. Custom panels can reuse the same column limits with `getGridColumnSettings(table, columnId)?.setWidth?.(208)`.

In a custom width editor, call `useGridColumnWidthDraft(columnId, settings)` and bind `draft.setText(text)` and `draft.apply()` to edit and apply the width.
