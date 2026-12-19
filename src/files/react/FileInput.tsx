import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import {
  type Attachment,
  attachDroppedFiles,
  type BrowserFileDrop,
  type FileCapabilities,
  getFileCapabilities,
  type PickOptions,
  type PickRejection,
  releaseAll,
} from 'onyxia/files/index.js'

import {
  rejectSelection,
  resolvePickerLimits,
  resolveSelectionLimits,
} from 'onyxia/files/selection-limits.js'

import {
  type AttachmentPickerBackend,
  useAttachmentPicker,
} from 'onyxia/files/react/useAttachmentPicker.js'

/** Feedback codes whose displayed text can be customized. */
export type FileInputStatus =
  | PickRejection
  | 'picker-unavailable'
  | 'drop-unavailable'
  | 'paste-unavailable'
  | 'directory-not-allowed'
  | 'selection-failed'

/** Optional text overrides for a controlled file field. */
export interface FileInputMessages {
  /** Picker button for a single file. */
  chooseFile?: string
  /** Picker button when multiple files are allowed. */
  chooseFiles?: string
  /** Text displayed next to the picker button when browser drops are enabled. */
  dropHint?: string
  /** Text displayed next to the picker button when pasting files is enabled. */
  pasteHint?: string
  /** Button that clears the current selection. */
  clearSelection?: string
  /** Button label for removing one attachment in append mode. */
  removeFile?(name: string): string
  /** Announcements keyed by selection failure or unsupported action. */
  status?: Partial<Record<FileInputStatus, string>>
}

/** Inputs for a controlled file field. The caller owns the attachments. */
export interface FileInputProps extends Omit<PickOptions, 'signal'> {
  /** Current selection, displayed until the caller replaces or clears it. */
  value: readonly Attachment[]
  /** Append to the current selection when multiple is enabled. Defaults to replace. */
  selectionMode?: 'replace' | 'append'
  /** Receives the complete next selection. Release removed attachments in the caller. */
  onChange(value: readonly Attachment[]): void
  /** Called when opening the picker or accepting files fails. */
  onError?(error: unknown): void
  /** Custom picker that returns owned attachments for the field to validate. Keep its identity stable while a selection is pending. */
  pick?: AttachmentPickerBackend
  /** Enable a drop target where browser file intake is available. */
  acceptDrop?: boolean
  /** Accept clipboard files when focus is inside the field on web. */
  acceptPaste?: boolean
  /** Disable selecting, dropping, pasting, or removing files and discard pending selections. */
  disabled?: boolean
  /** Text for the picker trigger. Takes precedence over messages. */
  label?: string
  /** Localized labels and feedback. Unspecified text keeps its default. */
  messages?: FileInputMessages
  /** CSS class for the field wrapper. */
  className?: string
}

type BrowserFileEvent = {
  preventDefault(): void
  dataTransfer: BrowserFileDrop & { types: readonly string[] }
}

const statusMessages: Record<FileInputStatus, string> = {
  'too-many-files': 'Too many files selected.',
  'file-too-large': 'A selected file exceeds the size limit.',
  'total-too-large': 'The selection exceeds the combined size limit.',
  'unknown-size': 'A selected file has no reported size.',
  'mime-type-not-allowed': 'A selected file type is unavailable for this field.',
  'unknown-mime-type': 'A selected file has no reported type.',
  'extension-not-allowed': 'A selected file has an unsupported extension.',
  'picker-unavailable': 'File selection is unavailable.',
  'drop-unavailable': 'File drop is unavailable.',
  'paste-unavailable': 'Pasting files is unavailable.',
  'directory-not-allowed': 'Folders cannot be attached. Choose individual files.',
  'selection-failed': 'Could not select files.',
}

const attachmentKeys = new WeakMap<Attachment, number>()
let nextAttachmentKey = 0

function attachmentKey(attachment: Attachment) {
  const existing = attachmentKeys.get(attachment)

  if (existing !== undefined) {
    return existing
  }

  const key = nextAttachmentKey++

  attachmentKeys.set(attachment, key)
  return key
}

/** Manage a controlled file field, transfers, status and removal focus. */
export function useFileInput({
  value,
  selectionMode = 'replace',
  onChange,
  onError,
  pick,
  acceptDrop,
  acceptPaste,
  disabled,
  messages,
  type,
  multiple,
  maxFiles,
  maxFileBytes,
  maxTotalBytes,
  allowedMimeTypes,
  allowedExtensions,
}: FileInputProps) {
  const { open, pending, cancel } = useAttachmentPicker(pick)
  const selectionTarget = useRef<Pick<FileInputProps, 'onChange' | 'onError'> | null>(null)

  const pickerVersion = useRef(0)
  const committedValue = useRef(value)
  const trigger = useRef<HTMLButtonElement>(null)
  const removeButtons = useRef(new Map<Attachment, HTMLButtonElement>())
  const pendingFocus = useRef<{
    removed: Attachment
    button: HTMLButtonElement
    index: number
  } | null>(null)

  const [capabilities, setCapabilities] = useState<FileCapabilities>()

  const [status, setStatus] = useState<FileInputStatus>()

  const blocked = disabled || pending
  const append = multiple && selectionMode === 'append'
  const dropAvailable = acceptDrop && capabilities?.attachFiles
  const pasteAvailable = acceptPaste && capabilities?.attachFiles
  const limits = {
    maxFiles,
    maxFileBytes,
    maxTotalBytes,
    allowedMimeTypes: allowedMimeTypes ?? (typeof type === 'string' ? [type] : type),
    allowedExtensions,
  }

  // Equal MIME lists can be rebuilt by the caller on each render.
  const policy = JSON.stringify([
    typeof type === 'string' ? [type] : type,
    multiple ?? false,
    append ?? false,
    String(limits.maxFiles),
    String(maxFileBytes),
    String(maxTotalBytes),
    limits.allowedMimeTypes,
    allowedExtensions,
  ])

  useEffect(() => setCapabilities(getFileCapabilities()), [])
  useLayoutEffect(() => {
    selectionTarget.current = disabled ? null : { onChange, onError }

    return () => {
      selectionTarget.current = null
    }
  }, [disabled, onChange, onError])

  useLayoutEffect(
    () => () => {
      pickerVersion.current++
      cancel()
    },
    [cancel, disabled, pick, policy],
  )

  useLayoutEffect(() => {
    const previous = committedValue.current

    committedValue.current = value
    if (previous.length !== value.length || previous.some((file, index) => file !== value[index])) {
      pickerVersion.current++
      cancel()
    }
  }, [cancel, value])

  useLayoutEffect(() => {
    const removal = pendingFocus.current

    if (!removal || value.includes(removal.removed)) {
      return
    }

    const document = removal.button.ownerDocument
    const focused = document.activeElement

    if (focused && focused !== document.body && focused !== removal.button) {
      pendingFocus.current = null
      return
    }

    const next = append ? (value[removal.index] ?? value.at(-1)) : undefined
    const target = (next && removeButtons.current.get(next)) ?? trigger.current

    if (target?.hasAttribute('disabled')) {
      return
    }

    pendingFocus.current = null
    target?.focus()
  }, [append, blocked, value])

  function removeFile(file: Attachment, index: number, button: HTMLButtonElement) {
    if (button.ownerDocument?.activeElement === button) {
      pendingFocus.current = { removed: file, button, index }
    }

    setStatus(undefined)
    onChange(value.filter((attachment) => attachment !== file))
  }

  function handleError(error: unknown) {
    setStatus('selection-failed')
    selectionTarget.current?.onError?.(error)
  }

  async function deliver(attachments: readonly Attachment[], receive: typeof onChange) {
    if (!append) {
      receive(attachments)
      return
    }

    const next = [...committedValue.current, ...attachments]
    const reason = rejectSelection(next, resolveSelectionLimits(limits))

    if (reason) {
      setStatus(reason)
      await releaseAll(attachments)
      return
    }

    receive(next)
  }

  async function choose() {
    const version = pickerVersion.current

    setStatus(undefined)
    try {
      const result = await open({ type, multiple, ...limits })

      const receive = selectionTarget.current?.onChange

      if (!receive || pickerVersion.current !== version) {
        if (result.status === 'picked') {
          await releaseAll(result.attachments)
        }

        return
      }

      if (result.status === 'picked') {
        await deliver(result.attachments, receive)
      } else if (result.status === 'rejected') {
        setStatus(result.reason)
      } else if (result.status === 'unsupported') {
        setStatus('picker-unavailable')
      }
    } catch (error) {
      if (selectionTarget.current && pickerVersion.current === version) {
        handleError(error)
      }
    }
  }

  async function acceptTransfer(
    transfer: BrowserFileDrop,
    unavailable: 'drop-unavailable' | 'paste-unavailable',
  ) {
    if (blocked) {
      return
    }

    setStatus(undefined)
    try {
      const result = attachDroppedFiles(transfer, resolvePickerLimits({ ...limits, multiple }))

      if (result.status === 'attached' && result.attachments.length > 0) {
        await deliver(result.attachments, onChange)
      } else if (result.status === 'rejected') {
        setStatus(result.reason)
      } else if (result.status === 'unsupported') {
        setStatus(unavailable)
      }
    } catch (error) {
      handleError(error)
    }
  }

  // These DOM events are supplied only when browser file intake is present.
  const dropEvents = dropAvailable
    ? {
        onDragOver: (event: BrowserFileEvent) => {
          if (event.dataTransfer.types.includes('Files')) {
            event.preventDefault()
          }
        },
        onDrop: (event: BrowserFileEvent) => {
          if (event.dataTransfer.types.includes('Files')) {
            event.preventDefault()
            void acceptTransfer(event.dataTransfer, 'drop-unavailable')
          }
        },
      }
    : undefined

  const pasteEvents = pasteAvailable
    ? {
        onPaste: (event: {
          preventDefault(): void
          clipboardData: (Pick<BrowserFileDrop, 'files'> & { files: { length: number } }) | null
        }) => {
          if (blocked || !event.clipboardData?.files.length) {
            return
          }

          event.preventDefault()
          void acceptTransfer(event.clipboardData, 'paste-unavailable')
        },
      }
    : undefined

  return {
    pending,
    cancel,
    status,
    statusMessage: status && (messages?.status?.[status] ?? statusMessages[status]),
    append,
    dropAvailable,
    pasteAvailable,
    rootProps: { ...dropEvents, ...pasteEvents },
    triggerProps: {
      type: 'button',
      disabled: blocked || (!pick && !capabilities?.pick),
      onClick: choose,
      ref: trigger,
    } satisfies import('react').JSX.IntrinsicElements['button'],
    clearProps: {
      type: 'button',
      disabled,
      onClick: () => {
        setStatus(undefined)
        onChange([])
      },
    } satisfies import('react').JSX.IntrinsicElements['button'],
    files: Array.from(new Set(value)),
    getRemoveProps: (file: Attachment, index: number) =>
      ({
        type: 'button',
        disabled,
        ref: (button) => {
          if (button) {
            removeButtons.current.set(file, button)
          } else {
            removeButtons.current.delete(file)
          }
        },
        onClick: (event) => removeFile(file, index, event.currentTarget),
      }) satisfies import('react').JSX.IntrinsicElements['button'],
  }
}

/**
 * Choose or drop files into a controlled field. Cancelling leaves the current selection in place.
 * Changing the controlled attachments discards a pending picker result.
 *
 * @featured
 */
export function FileInput(props: FileInputProps) {
  const { className, label, messages, multiple, value } = props
  const field = useFileInput(props)
  const { append, dropAvailable, pasteAvailable } = field

  return (
    <div className={className} {...field.rootProps}>
      <button {...field.triggerProps}>
        {label ??
          (multiple
            ? (messages?.chooseFiles ?? 'Choose files')
            : (messages?.chooseFile ?? 'Choose file'))}
      </button>
      {dropAvailable && <span> {messages?.dropHint ?? 'or drop here'}</span>}
      {pasteAvailable && <span> {messages?.pasteHint ?? 'or paste files here'}</span>}
      {value.length > 0 && (
        <>
          {append ? (
            <ul>
              {field.files.map((file, index) => (
                <li key={attachmentKey(file)}>
                  <button {...field.getRemoveProps(file, index)}>
                    {messages?.removeFile?.(file.name) ?? `Remove ${file.name}`}
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p>{value.map((file) => file.name).join(', ')}</p>
          )}
          <button {...field.clearProps}>{messages?.clearSelection ?? 'Clear selection'}</button>
        </>
      )}
      <span role="status" style={{ display: 'block' }}>
        {field.statusMessage}
      </span>
    </div>
  )
}
