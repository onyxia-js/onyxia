import { expect, test } from 'bun:test'
import { createForm, persistFormDraft } from '../src/valtio/form/index'

function deferred<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((done) => {
    resolve = done
  })

  return { promise, resolve }
}

test('draft, dirty baseline, field issues and validation', async () => {
  const form = createForm({
    initialValues: { email: '', password: '' },
    validate: (v) => ({
      email: v.email.includes('@') ? null : { code: 'invalid' },
    }),
  })

  expect(form.getSnapshot().isValid).toBe(false)
  form.touch('email')
  expect(form.getSnapshot().fields.email.touched).toBe(true)
  expect(await form.validate()).toBe(false)
  form.setError('email', { code: 'taken' }, 'server')
  form.values.password = 'new'
  await form.validateField('password')
  expect(form.getSnapshot().fields.email.error?.code).toBe('taken')
  form.values.email = 'a@b'
  expect(form.getSnapshot().fields.email.error).toBeNull()
  expect(await form.validate()).toBe(true)
  expect(form.getSnapshot().isDirty).toBe(true)
  form.commitBaseline()
  expect(form.getSnapshot().isDirty).toBe(false)
  form.values.email = 'changed'
  form.reset()
  expect(form.getSnapshot().values.email).toBe('a@b')
})

test('old validations cannot publish after a newer edit', async () => {
  const first = deferred<{ name: { code: string } }>()
  const form = createForm({
    initialValues: { name: '' },
    validateOn: 'submit',
    validate: () => first.promise,
  })

  const pending = form.validate()

  form.values.name = 'new'
  first.resolve({ name: { code: 'old' } })
  expect(await pending).toBe(false)
  expect(form.getSnapshot().fields.name.error).toBeNull()
  expect(form.getSnapshot().status).toBe('unchecked')
})

test('reset and restart makes old submission harmless', async () => {
  const a = deferred<void>(),
    b = deferred<void>()

  const form = createForm({ initialValues: { name: '' } })
  let runs = 0
  const submit = form.handleSubmit(async (_values, attempt) => {
    runs++
    if (runs === 1) {
      await a.promise
      attempt.setError('name', { code: 'old' })
    } else {
      await b.promise
    }
  })

  const first = submit()

  await Promise.resolve()
  await Promise.resolve()
  form.reset()

  const second = submit()

  await Promise.resolve()
  await Promise.resolve()
  a.resolve()
  await first
  expect(form.getSnapshot().isSubmitting).toBe(true)
  expect(form.getSnapshot().fields.name.error).toBeNull()
  b.resolve()
  await second
  expect(form.getSnapshot().isSubmitting).toBe(false)
  expect(runs).toBe(2)
})

test('persistence restores selected values without overwriting edits during read', async () => {
  const read = deferred<string | null>()
  const store = new Map<string, string>()
  const form = createForm({ initialValues: { name: '', token: '' } })
  const persistence = persistFormDraft(form, {
    key: 'draft',
    fields: ['name'],
    storage: {
      getItem: () => read.promise,
      setItem: (k, v) => {
        store.set(k, v)
      },
      removeItem: (k) => {
        store.delete(k)
      },
    },
    decode: (value) => value as { name: string },
  })

  form.values.name = 'edited'
  read.resolve(
    JSON.stringify({
      version: 1,
      savedAt: Date.now(),
      values: { name: 'old', token: 'secret' },
    }),
  )

  await persistence.ready
  await persistence.clear()
  expect(form.values.name).toBe('edited')
  expect(form.values.token).toBe('')
  expect(store.size).toBe(0)
  persistence.dispose()
})

test('array removal clears errors on shifted rows', () => {
  const form = createForm({
    initialValues: { rows: [{ name: 'a' }, { name: 'b' }] },
  })

  form.setError('rows.0.name', { code: 'bad' })
  form.values.rows.splice(0, 1)
  expect(form.getSnapshot().fields['rows.0.name'].error).toBeNull()
})

test('change validation observes direct writes and invalidates stale checks', async () => {
  const form = createForm({
    initialValues: { name: '' },
    validateOn: 'change',
    validate: (values) => ({ name: values.name ? null : { code: 'required' } }),
  })

  form.values.name = 'Ada'
  await Promise.resolve()
  await Promise.resolve()
  expect(form.getSnapshot().status).toBe('valid')
  form.values.name = ''
  expect(form.getSnapshot().status).toBe('unchecked')
  await Promise.resolve()
  await Promise.resolve()
  expect(form.getSnapshot().fields.name.error?.code).toBe('required')
})

test('submission skips duplicate calls and ignores errors after a field was edited and reverted', async () => {
  const pending = deferred<void>()
  const form = createForm({ initialValues: { name: 'Ada' } })
  let calls = 0
  const submit = form.handleSubmit(async (_values, attempt) => {
    calls++
    await pending.promise
    attempt.setError('name', { code: 'taken' })
  })

  const first = submit()

  await submit()
  await Promise.resolve()
  await Promise.resolve()
  form.values.name = 'Grace'
  form.values.name = 'Ada'
  pending.resolve()
  await first
  expect(calls).toBe(1)
  expect(form.getSnapshot().fields.name.error).toBeNull()
})

test('validation rejection is reported and submission is unlocked', async () => {
  const failure = new Error('validation failed')
  const form = createForm({
    initialValues: { name: '' },
    validate: () => {
      throw failure
    },
  })

  await expect(form.handleSubmit(() => {})()).rejects.toBe(failure)
  expect(form.getSnapshot().isSubmitting).toBe(false)
  expect(form.getSnapshot().validationError).toBe(failure)
})

test('clearing a draft prevents a pending restore from reviving it', async () => {
  const read = deferred<string | null>()
  const form = createForm({ initialValues: { name: '' } })
  const draft = persistFormDraft(form, {
    key: 'draft',
    fields: ['name'],
    storage: {
      getItem: () => read.promise,
      setItem: () => {},
      removeItem: () => {},
    },
    decode: (value) => value as { name: string },
  })

  await draft.clear()
  read.resolve(
    JSON.stringify({
      version: 1,
      savedAt: Date.now(),
      values: { name: 'old' },
    }),
  )

  await draft.ready
  expect(form.values.name).toBe('')
  draft.dispose()
})

test('rejected old submissions do not overwrite a new draft and callback failures propagate', async () => {
  const form = createForm({ initialValues: { value: '' } })
  const check = deferred<{ value: null }>()
  const validating = createForm({
    initialValues: { value: '' },
    validate: () => check.promise,
  })

  let calls = 0
  const submit = validating.handleSubmit(() => {
    calls++
  })

  const pending = submit()

  validating.values.value = 'new'
  check.resolve({ value: null })
  await pending
  expect(calls).toBe(0)

  const failure = new Error('offline')

  await expect(
    form.handleSubmit(() => {
      throw failure
    })(),
  ).rejects.toBe(failure)

  expect(form.getSnapshot().isSubmitting).toBe(false)
})

test('replacing an array row clears metadata even when its values are equal', () => {
  const form = createForm({ initialValues: { rows: [{ name: 'Ada' }] } })

  form.setError('rows.0.name', { code: 'old' })
  form.values.rows[0] = { name: 'Ada' }
  expect(form.getSnapshot().fields['rows.0.name'].error).toBeNull()
})

test('accepting the baseline removes the saved draft', async () => {
  const storage = new Map<string, string>()
  const form = createForm({ initialValues: { name: '' } })
  const draft = persistFormDraft(form, {
    key: 'draft',
    fields: ['name'],
    decode: (value) => value as { name: string },
    storage: {
      getItem: (key) => storage.get(key) ?? null,
      setItem: (key, value) => {
        storage.set(key, value)
      },
      removeItem: (key) => {
        storage.delete(key)
      },
    },
  })

  await draft.ready
  form.values.name = 'Ada'
  await Promise.resolve()
  await Promise.resolve()
  expect(storage.has('draft')).toBe(true)
  form.commitBaseline()
  await Promise.resolve()
  await Promise.resolve()
  await Promise.resolve()
  expect(storage.has('draft')).toBe(false)
  draft.dispose()
})

test('field hooks only rerender for fields they read', async () => {
  const React = await import('react')
  const { act, create } = await import('react-test-renderer')
  const form = createForm({
    initialValues: { first: '', second: '' },
    validateOn: 'submit',
  })

  let firstRenders = 0
  let secondRenders = 0
  function First() {
    firstRenders++

    const field = form.useField('first')

    return React.createElement('span', null, field.value)
  }

  function Second() {
    secondRenders++

    const field = form.useField('second')

    return React.createElement('span', null, field.value)
  }

  const realm = globalThis as typeof globalThis & {
    IS_REACT_ACT_ENVIRONMENT?: boolean
  }

  const previous = realm.IS_REACT_ACT_ENVIRONMENT

  realm.IS_REACT_ACT_ENVIRONMENT = true

  let renderer: ReturnType<typeof create> | undefined

  try {
    await act(async () => {
      renderer = create(
        React.createElement(
          React.Fragment,
          null,
          React.createElement(First),
          React.createElement(Second),
        ),
      )
    })

    const beforeFirst = firstRenders
    const beforeSecond = secondRenders

    await act(async () => {
      form.values.first = 'Ada'
    })

    expect(firstRenders).toBeGreaterThan(beforeFirst)
    expect(secondRenders).toBe(beforeSecond)
    await act(async () => {
      renderer?.unmount()
    })
  } finally {
    realm.IS_REACT_ACT_ENVIRONMENT = previous
  }
})

test('restoration does not overwrite fields touched before or during loading', async () => {
  const pending = deferred<string | null>()
  const form = createForm({ initialValues: { a: '', b: '', c: '' } })

  form.touch('a')

  const draft = persistFormDraft(form, {
    key: 'draft',
    fields: ['a', 'b', 'c'],
    storage: {
      getItem: () => pending.promise,
      setItem: () => {},
      removeItem: () => {},
    },
    decode: (value) => value as { a: string; b: string; c: string },
  })

  form.touch('b')
  pending.resolve(
    JSON.stringify({
      version: 1,
      savedAt: Date.now(),
      values: { a: 'old-a', b: 'old-b', c: 'old-c' },
    }),
  )

  await draft.ready
  expect(form.values).toEqual({ a: '', b: '', c: 'old-c' })
  draft.dispose()
})

test('empty nested containers are tracked as dirty and saved', async () => {
  const entries = new Map<string, string>()
  const form = createForm({ initialValues: { rows: ['a'] as string[] } })
  const draft = persistFormDraft(form, {
    key: 'draft',
    fields: ['rows'],
    decode: (value) => value as { rows: string[] },
    storage: {
      getItem: (key) => entries.get(key) ?? null,
      setItem: (key, value) => {
        entries.set(key, value)
      },
      removeItem: (key) => {
        entries.delete(key)
      },
    },
  })

  await draft.ready
  form.values.rows.splice(0, 1)
  await Promise.resolve()
  await Promise.resolve()
  await Promise.resolve()
  expect(form.getSnapshot().fields.rows.dirty).toBe(true)
  expect(JSON.parse(entries.get('draft') ?? '{}').values.rows).toEqual([])
  draft.dispose()
})

test('concurrent validation of different fields keeps both results', async () => {
  const first = deferred<{ a: { code: string }; b: { code: string } }>()
  const second = deferred<{ a: { code: string }; b: { code: string } }>()
  let count = 0
  const form = createForm({
    initialValues: { a: '', b: '' },
    validate: () => (++count === 1 ? first.promise : second.promise),
  })

  const a = form.validateField('a')
  const b = form.validateField('b')

  second.resolve({ a: { code: 'a-error' }, b: { code: 'b-error' } })
  await b
  expect(form.getSnapshot().status).toBe('validating')
  first.resolve({ a: { code: 'a-error' }, b: { code: 'b-error' } })
  await a
  expect(form.getSnapshot().fields.a.error?.code).toBe('a-error')
  expect(form.getSnapshot().fields.b.error?.code).toBe('b-error')
  expect(form.getSnapshot().status).toBe('unchecked')
})

test('clearing a submitted draft is not undone by submission state changes', async () => {
  const entries = new Map<string, string>()
  const form = createForm({ initialValues: { name: '' } })
  const draft = persistFormDraft(form, {
    key: 'draft',
    fields: ['name'],
    decode: (value) => value as { name: string },
    storage: {
      getItem: (key) => entries.get(key) ?? null,
      setItem: (key, value) => {
        entries.set(key, value)
      },
      removeItem: (key) => {
        entries.delete(key)
      },
    },
  })

  await draft.ready
  form.values.name = 'Ada'
  await form.handleSubmit(async () => {
    await draft.clear()
  })()

  await Promise.resolve()
  await Promise.resolve()
  expect(entries.has('draft')).toBe(false)
  draft.dispose()
})

test('field names inherited from Object.prototype have independent metadata', () => {
  const form = createForm({ initialValues: { toString: '' } })

  form.touch('toString')
  form.setError('toString', { code: 'required' })
  expect(form.getSnapshot().fields.toString.touched).toBe(true)
  expect(form.getSnapshot().fields.toString.error?.code).toBe('required')
})

test('expired drafts are removed and malformed drafts report an error', async () => {
  const entries = new Map<string, string>()

  entries.set('expired', JSON.stringify({ version: 1, savedAt: 1, values: { name: 'old' } }))

  entries.set('invalid', '{')

  const storage = {
    getItem: (key: string) => entries.get(key) ?? null,
    setItem: (key: string, value: string) => {
      entries.set(key, value)
    },
    removeItem: (key: string) => {
      entries.delete(key)
    },
  }

  const errors: unknown[] = []
  const form = createForm({ initialValues: { name: '' } })
  const expired = persistFormDraft(form, {
    key: 'expired',
    fields: ['name'],
    storage,
    maxAgeMs: 1000,
    decode: (value) => value as { name: string },
  })

  await expired.ready
  expect(entries.has('expired')).toBe(false)
  expect(form.values.name).toBe('')
  expired.dispose()

  const invalid = persistFormDraft(form, {
    key: 'invalid',
    fields: ['name'],
    storage,
    decode: (value) => value as { name: string },
    onError: (error) => {
      errors.push(error)
    },
  })

  await invalid.ready
  expect(errors).toHaveLength(1)
  expect(form.values.name).toBe('')
  invalid.dispose()
})

test('clear waits for an earlier storage write and dispose prevents late restore', async () => {
  const write = deferred<void>()
  const entries = new Map<string, string>()
  const form = createForm({ initialValues: { name: '' } })
  const storage = {
    getItem: () => null,
    async setItem(key: string, value: string) {
      await write.promise
      entries.set(key, value)
    },
    removeItem(key: string) {
      entries.delete(key)
    },
  }

  const draft = persistFormDraft(form, {
    key: 'draft',
    fields: ['name'],
    storage,
    decode: (value) => value as { name: string },
  })

  await draft.ready
  form.values.name = 'Ada'

  const cleared = draft.clear()

  write.resolve()
  await cleared
  expect(entries.has('draft')).toBe(false)
  draft.dispose()

  const read = deferred<string | null>()
  const other = createForm({ initialValues: { name: '' } })
  const pending = persistFormDraft(other, {
    key: 'other',
    fields: ['name'],
    storage: { ...storage, getItem: () => read.promise },
    decode: (value) => value as { name: string },
  })

  pending.dispose()
  read.resolve(
    JSON.stringify({
      version: 1,
      savedAt: Date.now(),
      values: { name: 'old' },
    }),
  )

  await pending.ready
  expect(other.values.name).toBe('')
})

test('storage failures are reported without interrupting form editing', async () => {
  const errors: unknown[] = []
  const failure = new Error('storage unavailable')
  const form = createForm({ initialValues: { name: '' } })
  const draft = persistFormDraft(form, {
    key: 'draft',
    fields: ['name'],
    decode: (value) => value as { name: string },
    onError: (error) => {
      errors.push(error)
    },
    storage: {
      getItem: () => null,
      setItem: () => {
        throw failure
      },
      removeItem: () => {},
    },
  })

  await draft.ready
  form.values.name = 'Ada'
  await Promise.resolve()
  await Promise.resolve()
  await Promise.resolve()
  expect(form.values.name).toBe('Ada')
  expect(errors).toContain(failure)
  draft.dispose()
})

test('a reopened draft waits for the previous owner and preserves explicit clears', async () => {
  const gate = deferred<void>()
  let saved: string | null = null
  const storage = {
    getItem: () => saved,
    async setItem(_: string, value: string) {
      await gate.promise
      saved = value
    },
    removeItem() {
      saved = null
    },
  }

  function open() {
    const form = createForm({ initialValues: { note: 'old' as string | undefined } })
    const draft = persistFormDraft(form, {
      key: 'x',
      storage,
      fields: ['note'],
      decode: (value) => value as { note?: string },
    })

    return { form, draft }
  }

  const first = open()

  await first.draft.ready
  first.form.values.note = 'first'
  first.draft.dispose()

  const second = open()

  gate.resolve()
  await second.draft.ready
  expect(second.form.values.note).toBe('first')
  second.form.values.note = undefined
  await second.draft.flush()
  second.draft.dispose()

  const third = open()

  await third.draft.ready
  expect(third.form.values.note).toBeUndefined()
  third.draft.dispose()
})

test('explicit draft operations reject without poisoning subsequent writes', async () => {
  const form = createForm({ initialValues: { name: '' } })
  const failure = new Error('offline')
  let offline = true
  function write() {
    if (offline) {
      throw failure
    }
  }

  const draft = persistFormDraft(form, {
    key: 'x',
    fields: ['name'],
    decode: () => ({}),
    storage: { getItem: () => null, setItem: write, removeItem: write },
  })

  await draft.ready
  form.values.name = 'Ada'
  await expect(draft.flush()).rejects.toBe(failure)
  await expect(draft.clear()).rejects.toBe(failure)
  offline = false
  await draft.clear()
  draft.dispose()
})

test('an expired read cannot remove a newer draft saved by another editor', async () => {
  const gate = deferred<string>()
  let saved: string | null = null
  let first = true
  const storage = {
    getItem() {
      if (first) {
        first = false
        return gate.promise
      }

      return saved
    },
    setItem(_: string, value: string) {
      saved = value
    },
    removeItem() {
      saved = null
    },
  }

  function open() {
    const form = createForm({ initialValues: { name: '' } })
    const draft = persistFormDraft(form, {
      storage,
      key: 'k',
      fields: ['name'],
      decode: (v) => v as { name: string },
      maxAgeMs: 60000,
    })

    return { form, draft }
  }

  const stale = open(),
    fresh = open()

  await fresh.draft.ready
  fresh.form.values.name = 'new'
  await fresh.draft.flush()
  gate.resolve(JSON.stringify({ version: 1, savedAt: 1, values: { name: 'old' } }))
  await stale.draft.ready
  expect(JSON.parse(saved ?? '{}').values).toEqual({ name: 'new' })
  stale.draft.dispose()
  fresh.draft.dispose()
})

test('drafts preserve nested undefined, omitted properties and array nulls before decoding', async () => {
  let saved: string | null = null
  const storage = {
    getItem: () => saved,
    setItem(_: string, value: string) {
      saved = value
    },
    removeItem() {
      saved = null
    },
  }

  function open() {
    const initialValues = {
      rows: [
        {
          name: 'Ada' as string | undefined,
          items: ['x', null] as (string | null | undefined)[],
          details: { nickname: 'A' } as { nickname?: string },
        },
      ],
    }

    const form = createForm({ initialValues })
    const draft = persistFormDraft(form, {
      storage,
      key: 'k',
      fields: ['rows'],
      decode: (v) => v as typeof initialValues,
    })

    return { form, draft }
  }

  const a = open()

  await a.draft.ready
  delete a.form.values.rows[0].details.nickname
  a.form.values.rows[0].name = undefined
  a.form.values.rows[0].items[0] = undefined
  await a.draft.flush()
  a.draft.dispose()

  const b = open()

  await b.draft.ready
  expect(b.form.values.rows[0].items[0]).toBeUndefined()
  expect(b.form.values.rows[0].items[1]).toBeNull()
  expect(b.form.values.rows[0].name).toBeUndefined()
  expect(Object.hasOwn(b.form.values.rows[0], 'name')).toBe(true)
  expect(Object.hasOwn(b.form.values.rows[0].details, 'nickname')).toBe(false)
  b.draft.dispose()
})

test('touching during restore preserves the stored field across edits and reopening', async () => {
  let stored: string | null = JSON.stringify({
    version: 1,
    savedAt: Date.now(),
    values: { name: 'saved' },
  })

  const storage = {
    getItem: () => stored,
    setItem: (_key: string, value: string) => {
      stored = value
    },
    removeItem: () => {
      stored = null
    },
  }

  function open() {
    const form = createForm({ initialValues: { name: '', city: '' } })
    const draft = persistFormDraft(form, {
      storage,
      key: 'profile',
      fields: ['name', 'city'],
      decode: (value) => value as { name: string; city: string },
    })

    return { form, draft }
  }

  const { form, draft } = open()

  form.touch('name')
  await draft.flush()
  expect(form.values.name).toBe('')
  expect(stored).not.toBeNull()
  form.values.city = 'Paris'
  await draft.flush()
  draft.dispose()

  const reopened = open()

  await reopened.draft.ready
  expect(reopened.form.values).toEqual({ name: 'saved', city: 'Paris' })
  reopened.draft.dispose()
})
