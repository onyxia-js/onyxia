### Keep cell edits across virtual scrolling

Use `useGridCellEditor(save)` with custom cell controls to retain a draft while its virtual row is offscreen. The hook tracks saving and validation errors, and supplies an abort signal when an edit is canceled or replaced.
