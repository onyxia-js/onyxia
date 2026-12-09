---
hype: 40
---

### Clear specific grid selections

Call `selection.clearIds(missingIds, { ifUnchanged: true })` after checking which selected IDs still exist. The guarded action preserves newer selection changes and can clear unloaded IDs.
