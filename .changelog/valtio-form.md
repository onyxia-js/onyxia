---
hype: 45
---

### Manage editable Valtio forms

Validate a name before saving and disable the submit button while the request runs.

```tsx
import { createForm } from 'onyxia/valtio/form'
import { useState } from 'react'

function Profile({ save }: { save: (name: string) => Promise<void> }) {
  const [form] = useState(() => createForm({
    initialValues: { name: '' },
    validate: ({ name }) => ({ name: name.trim() ? null : { code: 'required' } }),
  }))
  const name = form.useField('name')
  const { isSubmitting } = form.useSnapshot()
  const submit = form.handleSubmit(({ name }) => save(name))
  return (
    <>
      <input aria-label="Name" value={name.value} onBlur={name.onBlur}
        onChange={(event) => name.setValue(event.currentTarget.value)} />
      {name.touched && name.error && <p>Enter a name.</p>}
      <button disabled={isSubmitting} onClick={() => void submit()}>Save</button>
    </>
  )
}
```

On the web, restore only the name from local storage. Clear the draft after a successful save and dispose the subscription when editing ends.

```ts
import { createForm, persistFormDraft } from 'onyxia/valtio/form'

const form = createForm({ initialValues: { name: '', password: '' } })
const draft = persistFormDraft(form, {
  key: 'profile-user-123',
  fields: ['name'],
  storage: localStorage,
  decode(value) {
    return value && typeof value === 'object' && 'name' in value &&
      typeof value.name === 'string' ? { name: value.name } : {}
  },
})
await draft.ready

async function finishEditing(saved: boolean) {
  try {
    if (saved) await draft.clear()
  } finally {
    draft.dispose()
  }
}
```

See the [form guide](../src/valtio/form/README.md) for field bindings and draft storage.

#### Limitations

Forms require Valtio and support plain values with dot-separated field paths. Draft persistence requires an application-provided storage adapter and decoder.
