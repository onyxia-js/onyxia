---
hype: 25
---

### Describe sibling positions in server-paged trees

Pass `getTreeRowPosition={(row) => row.original.siblingPosition}` when the server supplies a one-based position and sibling count. Set `count: -1` if the total is unknown.
