import { useState } from 'react'
import type { StyleCall } from '../style-calls.js'

export function StyleCalls({ calls }: { calls: readonly StyleCall[] }) {
  const [query, setQuery] = useState('')
  const filter = query.trim().toLowerCase()
  const visible = calls.filter((call) =>
    [call.location, call.source, call.className].some((text) =>
      text.toLowerCase().includes(filter),
    ),
  )

  return (
    <div className="dt-content">
      <input
        className="dt-input dt-style-filter"
        aria-label="Filter CSS calls"
        placeholder="Filter CSS calls"
        value={query}
        onChange={(event) => setQuery(event.currentTarget.value)}
      />
      {visible.map(({ location, source, className }) => (
        <section className="dt-editor-group dt-style-call" key={location}>
          <h2 className="dt-heading">{location}</h2>
          <pre>{source}</pre>
          <div>
            Classes <code>{className || 'None'}</code>
          </div>
        </section>
      ))}
      {!visible.length && (
        <p className="dt-empty" role="status">
          {calls.length
            ? 'No CSS calls match your filter.'
            : 'No CSS calls captured. Enable the DevTools Styles Bun plugin in the app’s development build.'}
        </p>
      )}
    </div>
  )
}
