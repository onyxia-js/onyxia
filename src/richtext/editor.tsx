import { forwardRef } from 'react'
import type { RichTextEditorHandle, RichTextEditorProps } from 'onyxia/richtext/contract.js'
import { PlatformEditor } from './platform-editor'

/**
 * Mounts a Tiptap-compatible headless editor for React on the web and across One hosts.
 * Native hosts render with One HTML and reuse the StarterKit schema, commands, and history.
 * The ref is populated once the editing surface is ready.
 *
 * @featured
 */
export const RichTextEditor = forwardRef<RichTextEditorHandle, RichTextEditorProps>(
  function RichTextEditor(props, ref) {
    return <PlatformEditor {...props} ref={ref} />
  },
)
