import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import {
  type Attachment,
  attachFiles,
  type BrowserFile,
  getFileCapabilities,
  type PickOptions,
  type PickRejection,
  release,
} from '../index.ts'

import {
  type AttachmentPickerBackend,
  useAttachmentPicker,
} from './useAttachmentPicker.ts'

/** Inputs for a controlled file field. The caller owns the attachments. */
export interface FileInputProps extends Omit<PickOptions, 'signal'> {
  /** Current selection, displayed until the caller replaces or clears it. */
  value: readonly Attachment[]
  /** Receives the complete next selection. Release removed attachments in the caller. */
  onChange(value: readonly Attachment[]): void
  /** Called when opening the picker or accepting a drop fails. */
  onError?(error: unknown): void
  /** Custom picker that applies supplied options and returns owned attachments. */
  pick?: AttachmentPickerBackend
  /** Enable a drop target where browser file intake is available. */
  acceptDrop?: boolean
  /** Disable selecting, dropping, or clearing files and discard pending selections. */
  disabled?: boolean
  /** Text for the picker trigger. */
  label?: string
  /** CSS class for the field wrapper. */
  className?: string
}

type BrowserFileEvent = {
  preventDefault(): void
  dataTransfer: { files: Iterable<BrowserFile> }
}

const rejectionMessages: Record<PickRejection, string> = {
  'too-many-files': 'Too many files selected.',
  'file-too-large': 'A selected file exceeds the size limit.',
  'total-too-large': 'The selection exceeds the combined size limit.',
  'unknown-size': 'A selected file has no reported size.',
  'mime-type-not-allowed':
    'A selected file type is unavailable for this field.',
  'unknown-mime-type': 'A selected file has no reported type.',
}

/** Choose or drop files into a controlled field. Cancelling leaves the current selection in place. */
export function FileInput({
  value,
  onChange,
  onError,
  pick,
  acceptDrop,
  disabled,
  label,
  className,
  type,
  multiple,
  maxFiles,
  maxFileBytes,
  maxTotalBytes,
  allowedMimeTypes,
}: FileInputProps) {
  const { open, pending, cancel } = useAttachmentPicker(pick)
  const selectionTarget = useRef<typeof onChange | null>(null)
  const [capabilities, setCapabilities] =
    useState<ReturnType<typeof getFileCapabilities>>()

  const [message, setMessage] = useState('')

  useEffect(() => setCapabilities(getFileCapabilities()), [])
  useLayoutEffect(() => {
    selectionTarget.current = disabled ? null : onChange

    if (disabled) {
      cancel()
    }

    return () => {
      selectionTarget.current = null
    }
  }, [cancel, disabled, onChange])

  const blocked = disabled || pending
  const dropAvailable = acceptDrop && capabilities?.attachFiles
  const limits = {
    maxFiles: multiple ? maxFiles : Math.min(maxFiles ?? 1, 1),
    maxFileBytes,
    maxTotalBytes,
    allowedMimeTypes:
      allowedMimeTypes ?? (typeof type === 'string' ? [type] : type),
  }

  function handleError(error: unknown) {
    setMessage('Could not select files.')
    onError?.(error)
  }

  async function choose() {
    setMessage('')
    try {
      const result = await open({ type, multiple, ...limits })

      const receive = selectionTarget.current

      if (!receive) {
        if (result.status === 'picked') {
          await Promise.all(result.attachments.map(release))
        }

        return
      }

      if (result.status === 'picked') {
        receive(result.attachments)
      } else if (result.status === 'rejected') {
        setMessage(rejectionMessages[result.reason])
      } else if (result.status === 'unsupported') {
        setMessage('File selection is unavailable.')
      }
    } catch (error) {
      handleError(error)
    }
  }

  function drop(event: BrowserFileEvent) {
    event.preventDefault()
    if (blocked) {
      return
    }

    setMessage('')
    try {
      const result = attachFiles(event.dataTransfer.files, limits)

      if (result.status === 'attached' && result.attachments.length > 0) {
        onChange(result.attachments)
      } else if (result.status === 'rejected') {
        setMessage(rejectionMessages[result.reason])
      } else if (result.status === 'unsupported') {
        setMessage('File drop is unavailable.')
      }
    } catch (error) {
      handleError(error)
    }
  }

  // These DOM events are supplied only when browser file intake is present.
  const dropEvents = dropAvailable
    ? {
        onDragOver: (event: BrowserFileEvent) => event.preventDefault(),
        onDrop: drop,
      }
    : undefined

  return (
    <div className={className} {...dropEvents}>
      <button
        type="button"
        disabled={blocked || (!pick && !capabilities?.pick)}
        onClick={choose}
      >
        {label ?? (multiple ? 'Choose files' : 'Choose file')}
      </button>
      {dropAvailable && <span> or drop here</span>}
      {value.length > 0 && (
        <>
          <p>{value.map((file) => file.name).join(', ')}</p>
          <button
            type="button"
            disabled={blocked}
            onClick={() => {
              setMessage('')
              onChange([])
            }}
          >
            Clear selection
          </button>
        </>
      )}
      {message && <p role="status">{message}</p>}
    </div>
  )
}
