---
hype: 35
---

### Settle canceled cell saves promptly

Canceling a cell edit now resolves an awaiting `editor.commit()` to `false` even if the application’s save handler is still running. Pass its abort signal to cancel the underlying save.
