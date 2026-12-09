---
hype: 45
---

### Recover from empty grid results

The default grid offers to clear filters or return to the first page when applicable. Keep those actions and customize the empty dataset with `renderEmpty={(state, defaults) => state.reason === 'empty' ? <AddPerson /> : defaults}`.
