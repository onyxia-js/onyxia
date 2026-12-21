---
hype: 20
---

### Precompiled ArkType validation

Onyxia builds validators such as `isFileError` ahead of time so the packaged checks run without compiling a schema at startup.

```ts
import { isFileError } from 'onyxia/files'

export function fileErrorCode(error: unknown) {
  return isFileError(error) ? error.code : undefined
}
```

See the [files guide](../src/files/README.md).
