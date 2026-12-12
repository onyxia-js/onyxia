import { TextInput } from 'onyxia/controls'
import { createForm } from 'onyxia/valtio/form'
import { useState } from 'react'

export default function ProfileFormFixture() {
  const [form] = useState(() => createForm({
    initialValues: { name: '' },
    validate: (values) => ({ name: values.name.trim() ? null : { code: 'required' } }),
  }))
  const [saved, setSaved] = useState('')
  const state = form.useSnapshot()
  const name = form.useField('name')
  const submit = form.handleSubmit(async (values) => {
    setSaved(values.name)
    form.commitBaseline()
  })

  return (
    <main style={{ paddingTop: 'env(safe-area-inset-top)', paddingBottom: 'env(safe-area-inset-bottom)' }}>
      <h1>Profile</h1>
      <TextInput
        label="Name"
        value={name.value}
        onValueChange={name.setValue}
        onBlur={name.onBlur}
        error={name.touched && name.error?.code === 'required' ? <span data-testid="profile-error">Enter a name.</span> : undefined}
        data-testid="profile-name"
      />
      <button type="button" disabled={state.isSubmitting} onClick={() => { void submit() }}>Save profile</button>
      <output data-testid="profile-saved">{saved || 'Not saved'}</output>
      <output data-testid="profile-dirty">{state.isDirty ? 'Unsaved changes' : 'No unsaved changes'}</output>
    </main>
  )
}
