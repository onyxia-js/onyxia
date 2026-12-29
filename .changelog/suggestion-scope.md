---
hype: 32
---

### Refresh suggestions when accounts change

Pass `dataScope` to [Typeahead or Tokenizer](../src/controls/README.md) to discard pending results and rerun the current query when its dataset changes.

```tsx
import { Typeahead, type ControlOption } from 'onyxia/controls'

function People({ accountId, search }: {
  accountId: string
  search: (id: string, query: string, signal: AbortSignal) => Promise<ControlOption[]>
}) {
  return <Typeahead label="People" dataScope={accountId}
    loadOptions={(query, signal) => search(accountId, query, signal)} />
}
```

#### Limitations

Changing the scope preserves selections. Use a React key to reset uncontrolled selections too.
