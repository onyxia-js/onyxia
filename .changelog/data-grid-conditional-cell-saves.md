---
hype: 35
---

### Detect concurrent changes when saving a cell

`useGridCellEditor` passes the original cell value as the save handler's third argument. Apps can use it for a conditional write and keep the draft available if the server rejects a stale edit.
