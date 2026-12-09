import './Home.module.css'
import { SmoothCorners } from 'onyxia/smooth-corners'
import { useState } from 'react'

const title = 'My One app'
const pageStyle = {
  colorScheme: 'light dark',
  color: 'light-dark(#000, #fff)',
  backgroundColor: 'light-dark(#fff, #1c1c1e)',
  boxSizing: 'border-box',
  fontFamily: 'system-ui',
  minHeight: '100vh',
  padding: 24,
  paddingTop: 'calc(24px + env(safe-area-inset-top, 0px))',
  paddingBottom: 'calc(24px + env(safe-area-inset-bottom, 0px))',
} satisfies One.CSSProperties

export default function Home() {
  const [count, setCount] = useState(0)

  return (
    <main style={pageStyle}>
      <h1 style={{ margin: '0 0 16px', fontSize: 34, lineHeight: '41px' }}>{title}</h1>
      <SmoothCorners
        corners={{ radius: 24, smoothing: 0.6 }}
        frameStyle={{ width: count % 2 === 0 ? 120 : 160 }}
        shadows={{
          inner: { color: '#4338ca', offsetY: 2, blur: 3, opacity: 0.24 },
          outer: { color: '#273155', offsetY: 6, blur: 8, spread: 1, opacity: 0.3 },
        }}
        borders={{
          inner: { width: 3, color: '#818cf8' },
          middle: {
            width: 2,
            color: {
              type: 'linear',
              angle: 90,
              stops: [
                { offset: 0, color: '#4338ca' },
                { offset: 1, color: '#0891b2' },
              ],
            },
          },
          outer: { width: 4, color: '#818cf8', style: 'dashed', opacity: 0.6 },
        }}
      >
        <button
          type="button"
          style={{
            color: 'light-dark(#000, #fff)',
            backgroundColor: 'light-dark(#eee, #3a3a3c)',
            border: 0,
            boxSizing: 'border-box',
            display: 'block',
            minHeight: 56,
            width: '100%',
            padding: '10px 16px',
            fontFamily: 'inherit',
            fontSize: 17,
            fontWeight: 600,
            lineHeight: '24px',
          }}
          onClick={() => setCount((current) => current + 1)}
        >
          Count {count}
        </button>
      </SmoothCorners>
    </main>
  )
}
