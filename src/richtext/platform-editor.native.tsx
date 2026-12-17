import { forwardRef, lazy, Suspense } from 'react'
import type { RichTextEditorHandle, RichTextEditorProps } from 'onyxia/richtext/contract.js'

const NativeEditor = lazy(() => import('onyxia/richtext/native-editor.js'))

export const PlatformEditor = forwardRef<RichTextEditorHandle, RichTextEditorProps>(
  function PlatformEditor(props, ref) {
    return (
      <Suspense fallback={<div className={props.className} />}>
        <NativeEditor {...props} ref={ref} />
      </Suspense>
    )
  },
)
