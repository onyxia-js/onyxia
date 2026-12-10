import { forwardRef, lazy, Suspense } from 'react'
import type { RichTextEditorHandle, RichTextEditorProps } from './contract.ts'
import { WebEditor } from './web-editor.tsx'

const NativeEditor = lazy(() => import('./native-editor.tsx'))

/**
 * Mounts a Tiptap-compatible headless editor for React on the web and across One hosts.
 * Native hosts render with One HTML and reuse the StarterKit schema, commands, and history.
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
