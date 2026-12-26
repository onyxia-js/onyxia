import '../styled-system/styles.css'
import { One, useSearchParams } from 'one'
import { useEffect, useState } from 'react'
import { examples } from '../examples'
import { names } from '../catalog'
import { useGalleryAppearance } from '../appearance'
const endpoint = 'http://127.0.0.1:46781/' + One.platform
export default function Gallery() {
  const params = useSearchParams()
  const example = params.get('example')
  const requested = names.findIndex((name) => name === example)
  const [index, setIndex] = useState(0)
  useEffect(() => {
    if (example) return
    let disposed = false
    async function poll() {
      try {
        const response = await fetch(endpoint + '?shown=' + index)
        const next = Number(await response.text())
        if (
          !disposed &&
          Number.isInteger(next) &&
          next >= 0 &&
          next < names.length * 2 &&
          next !== index
        ) {
          setIndex(next)
          return
        }
      } catch {
        // The capture server may start after the app.
      }
      if (!disposed) setTimeout(poll, 100)
    }
    const timer = setTimeout(poll, 350)
    return () => {
      disposed = true
      clearTimeout(timer)
    }
  }, [index, example])
  const name = names[example ? Math.max(0, requested) : index % names.length]
  const Example = examples[name]
  const dark = example ? params.get('theme') === 'dark' : index >= names.length
  const scheme = dark ? 'dark' : 'light'
  useGalleryAppearance(scheme)
  return (
    <main
      key={index}
      className={scheme}
      style={{
        colorScheme: scheme,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        minHeight: '100vh',
        backgroundColor: 'var(--colors-onyxia-background)',
        color: 'var(--colors-onyxia-foreground)',
        paddingTop: 100,
      }}
    >
      <section style={{ width: 340, display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div style={{ fontSize: 13, fontWeight: 600, opacity: 0.65 }}>{name}</div>
        <Example />
      </section>
    </main>
  )
}
