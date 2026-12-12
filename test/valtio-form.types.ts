import { createForm } from '../src/valtio/form/index'

const form = createForm({
  initialValues: { user: { name: '' }, rows: [{ count: 0 }] },
})

form.touch('user.name')
form.touch('rows.0.count')
// @ts-expect-error Unknown fields are rejected.
form.touch('user.missing')
// @ts-expect-error Values have their declared field type.
form.values.rows[0].count = 'wrong'
// @ts-expect-error Array indexes are required.
form.touch('rows.count')
