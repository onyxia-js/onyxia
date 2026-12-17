import { useLayoutEffect, useState } from 'react'
import { type Attachment, borrowAttachmentUri } from 'onyxia/files/index.js'

export type {
  FileInputMessages,
  FileInputProps,
  FileInputStatus,
} from 'onyxia/files/react/FileInput.js'

export { FileInput, useFileInput } from 'onyxia/files/react/FileInput.js'
export type {
  AttachmentPicker,
  AttachmentPickerBackend,
} from 'onyxia/files/react/useAttachmentPicker.js'

export { useAttachmentPicker } from 'onyxia/files/react/useAttachmentPicker.js'

/** Whether a component can currently use its attachment URI. */
export type AttachmentUriState =
  | { status: 'idle' | 'pending' }
  | { status: 'ready'; uri: string }
  | { status: 'error'; error: unknown }

/**
 * Borrow an attachment URI for a component's preview.
 * The borrow ends when the attachment changes or the component unmounts.
 * The caller still owns and releases the attachment.
 *
 * @featured
 */
export function useAttachmentUri(attachment?: Attachment | null): AttachmentUriState {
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

  return current?.attachment === attachment ? current.state : { status: 'pending' }
}
