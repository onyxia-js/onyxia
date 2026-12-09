### Keep focus near a removed grid row

Use `<DataGrid keyboardNavigation focusNearestRow {...props} />` to keep keyboard focus in a neighboring row when the focused row disappears. Headless renderers can pass `focusNearestRow: true` to `useGridKeyboard`.

Use `recoverFocusedRow={(rowId, table) => findRelatedRow(rowId, table)?.id}` when the app should choose a displayed replacement before built-in recovery. If the focused column disappears in the same update, focus moves to a visible column in the replacement row.
