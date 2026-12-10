import { forwardRef, lazy, Suspense } from 'react'
import type { RichTextEditorHandle, RichTextEditorProps } from './contract.ts'
import { WebEditor } from './web-editor.tsx'

const NativeEditor = lazy(() => import('./native-editor.tsx'))

/**
 * Mounts a headless editor for React on the web and One on iOS, Android, and macOS.
 * The ref is populated once the editing surface is ready.
 *
 * @featured
 */
export const RichTextEditor = forwardRef<
  RichTextEditorHandle,
  RichTextEditorProps
>(function RichTextEditor(props, ref) {
  if (
    typeof process !== 'undefined' &&
    process.env.ONE_PLATFORM &&
    process.env.ONE_PLATFORM !== 'web'
  ) {
    return (
      <Suspense fallback={<div className={props.className} />}>
        <NativeEditor {...props} ref={ref} />
      </Suspense>
    )
  }

  return <WebEditor {...props} ref={ref} />
})
