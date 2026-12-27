import { useEffect, useState } from 'react'

export default function AppealFixture() {
  const [state, setState] = useState('loading')
  const [draft, setDraft] = useState('')
  useEffect(() => {
    void fetch('/api/me').then(response => response.json()).then(account => {
      if (account.suspended) setState('restricted')
    })
  }, [])

  async function submit() {
    setState('sending')
    const response = await fetch('/api/appeal', { method: 'POST', body: draft })
    setState(response.status === 409 ? 'conflict' : response.ok ? 'received' : 'failed')
  }

  if (state === 'loading') return null
  if (state === 'restricted') return (
    <main data-testid="restriction">
      <h1>Check account access</h1>
      <button data-testid="open-appeal" onClick={() => setState('editing')}>The account was suspended.</button>
    </main>
  )
  if (state === 'received') return <main data-testid="receipt">Appeal received — pending review</main>
  return (
    <main>
      <textarea aria-label="Explanation" data-testid="appeal-explanation" value={draft} onChange={event => setDraft(event.currentTarget.value)} />
      <button data-testid="submit-appeal" disabled={!draft || state === 'sending'} onClick={submit}>Submit appeal</button>
      {state === 'conflict' && <p data-testid="conflict">Your appeal could not be confirmed.</p>}
      {state === 'failed' && <p>Unable to send</p>}
      <output data-testid="draft">{draft}</output>
    </main>
  )
}
