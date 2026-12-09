import { useCallback, useEffect, useRef, useState } from 'react'
import { fileError } from '../file-error.ts'
import {
  type PickOptions,
  type PickResult,
  pick,
  releaseAll,
} from '../index.ts'

/** A custom picker that applies the options and transfers ownership on a picked result. */
export type AttachmentPickerBackend = (
  options: PickOptions,
) => Promise<PickResult>

/** Controls a component's outstanding system document picker. */
export interface AttachmentPicker {
  /** Whether the current picker is still open or finishing cleanup. */
  readonly pending: boolean
  /** Open the picker from a user event. The caller owns attachments from a successful result. */
  open(options?: Omit<PickOptions, 'signal'>): Promise<PickResult>
  /** Discard the current selection when the system picker finishes. */
  cancel(): void
}

/**
 * Open a document picker from React. Unmounting cancels the pending selection.
 * After an open call returns a successful selection, the caller releases its attachments.
 */
export function useAttachmentPicker(
  pickDocuments: AttachmentPickerBackend = pick,
): AttachmentPicker {
  const [pending, setPending] = useState(false)
  const active = useRef<AbortController | null>(null)
  const mounted = useRef(true)

  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
      active.current?.abort()
    }
  }, [])

  const cancel = useCallback(() => active.current?.abort(), [])

  const open = useCallback(
    async (options?: Omit<PickOptions, 'signal'>): Promise<PickResult> => {
      if (!mounted.current) {
        return { status: 'cancelled' }
      }

      if (active.current) {
        throw fileError(
          'E_ONYXIA_FILE_BUSY',
          'An attachment picker is already open',
        )
      }

      const controller = new AbortController()

      active.current = controller
      setPending(true)
      try {
        const result = await pickDocuments({
          ...options,
          signal: controller.signal,
        })

        if (controller.signal.aborted) {
          if (result.status === 'picked') {
            await releaseAll(result.attachments)
          }

          return { status: 'cancelled' }
        }

        return result
      } finally {
        active.current = null
        if (mounted.current) {
          setPending(false)
        }
      }
    },
    [pickDocuments],
  )

  return { pending, open, cancel }
}
