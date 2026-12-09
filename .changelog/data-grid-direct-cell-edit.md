---
hype: 45
---

### Open an app-owned cell editor with F2

Pass `onEditCell={(cell) => openEditor(cell)}` with `keyboardNavigation`. Return true when your app starts editing. The grid can still focus a cell’s existing control when the callback returns false.
