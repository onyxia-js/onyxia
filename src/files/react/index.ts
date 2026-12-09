import { useLayoutEffect, useState } from 'react'
import { type Attachment, borrowAttachmentUri } from '../index.ts'

/** Props for the controlled file picker and drop target. */
export type {
  FileInputMessages,
  FileInputProps,
  FileInputStatus,
} from './FileInput.tsx'

/** Render a controlled file picker and optional browser drop target. */
export { FileInput } from './FileInput.tsx'
/** Controls and optional backend for a React attachment picker. */
export type {
  AttachmentPicker,
  AttachmentPickerBackend,
} from './useAttachmentPicker.ts'

/** Open a document picker whose pending work is tied to a React component. */
export { useAttachmentPicker } from './useAttachmentPicker.ts'

/** Whether a component can currently use its attachment URI. */
export type AttachmentUriState =
  | { status: 'idle' | 'pending' }
  | { status: 'ready'; uri: string }
  | { status: 'error'; error: unknown }

/**
 * Borrow an attachment URI for a component's preview.
 * The borrow ends when the attachment changes or the component unmounts.
 * The caller still owns and releases the attachment.
 */
export function useAttachmentUri(
  attachment?: Attachment | null,
): AttachmentUriState {
  const [current, setCurrent] = useState<{
    attachment: Attachment
    state: AttachmentUriState
  }>()

  useLayoutEffect(() => {
    if (!attachment) {
      setCurrent(undefined)
      return
    }

    try {
      const borrow = borrowAttachmentUri(attachment)

      setCurrent({ attachment, state: { status: 'ready', uri: borrow.uri } })
      return () => borrow.release()
    } catch (error) {
      setCurrent({ attachment, state: { status: 'error', error } })
    }
  }, [attachment])

  if (!attachment) {
    return { status: 'idle' }
  }

  return current?.attachment === attachment
    ? current.state
    : { status: 'pending' }
}
