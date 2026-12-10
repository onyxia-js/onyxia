import { useMemo } from 'react'
import { Android } from 'one/android'
import type { SurfaceProps } from './surface.tsx'

export default function AndroidSurface({
  html,
  receive,
  fail,
  attach,
}: SurfaceProps) {
  const source = useMemo(() => ({ html }), [html])

  return (
    <Android.WebView
      ref={(view) =>
        attach(view ? (script) => view.evaluateJavaScript(script) : null)
      }
      source={source}
      style={{ width: '100%', height: '100%' }}
      onMessage={receive}
      onError={fail}
      onProcessTerminate={() => fail('The rich-text WebView terminated.')}
    />
  )
}
