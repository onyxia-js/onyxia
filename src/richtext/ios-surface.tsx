import { useMemo } from 'react'
import { WebView } from 'one/ios/web-view'
import type { SurfaceProps } from './surface.tsx'

export default function IOSSurface({
  html,
  receive,
  fail,
  attach,
}: SurfaceProps) {
  const source = useMemo(() => ({ html }), [html])

  return (
    <WebView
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
