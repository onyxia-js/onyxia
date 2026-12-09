import { type ComponentType, useId, useImperativeHandle } from 'react'
import type { TransportViewProps } from './use-iroh-webview'

export function appleIrohView(
  Page: ComponentType<{
    session: string
    script: string
    onMessage(message: string): void
    style?: TransportViewProps['style']
  }>,
  evaluate: (id: string, script: string) => Promise<void>,
) {
  return function AppleIrohView({
    ref,
    style,
    injectedJavaScript,
    onMessage,
    onError,
  }: TransportViewProps) {
    const session = useId()
    useImperativeHandle(
      ref,
      () => ({
        evaluateJavaScript(script) {
          void evaluate(session, script).catch((error: unknown) => {
            onError(
              error instanceof Error
                ? error.message
                : 'The Iroh transport could not run.',
            )
          })
        },
        goBack() {},
        goForward() {},
        reload() {},
      }),
      [session, onError],
    )

    return (
      <Page
        session={session}
        script={injectedJavaScript}
        onMessage={onMessage}
        style={style}
      />
    )
  }
}
