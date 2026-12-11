import { useCallback, useLayoutEffect, useRef, useState } from 'react'
import { fileError, isAbortError } from 'onyxia/files/file-error.js'
import {
  type PickOptions,
  type PickResult,
  pick,
  releaseAll,
} from 'onyxia/files/index.js'

import { rejectSelection, resolvePickerLimits } from 'onyxia/files/selection-limits.js'

/** A custom picker that transfers ownership of its picked attachments to the hook. */
export type AttachmentPickerBackend = (
  options: PickOptions,
) => Promise<PickResult>

/** Controls a component's outstanding system document picker. */
export interface AttachmentPicker {
  /** Whether the current picker is still open or finishing cleanup. */
  readonly pending: boolean
  /** Open the picker from a user event, with optional caller cancellation. The caller owns picked attachments. */
  open(options?: PickOptions): Promise<PickResult>
  /** Discard the current selection when the system picker finishes. */
  cancel(): void
}

/**
 * Open a document picker from React. Unmounting cancels the pending selection.
 * After an open call returns a successful selection, the caller releases its attachments.
 * An empty selection or a cancelled custom picker rejecting with AbortError returns a cancelled result.
 *
 * @featured
 */
export function useAttachmentPicker(
  pickDocuments: AttachmentPickerBackend = pick,
): AttachmentPicker {
  const [pending, setPending] = useState(false)
  const active = useRef<AbortController | null>(null)
  const mounted = useRef(true)

  useLayoutEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
      active.current?.abort()
    }
  }, [])

  const cancel = useCallback(() => active.current?.abort(), [])

  const open = useCallback(
    async ({ signal, ...options }: PickOptions = {}): Promise<PickResult> => {
      if (!mounted.current || signal?.aborted) {
        return { status: 'cancelled' }
      }

      if (active.current) {
        throw fileError(
          'E_ONYXIA_FILE_BUSY',
          'An attachment picker is already open',
        )
      }

      const limits = resolvePickerLimits(options)
      const controller = new AbortController()
      const abortFromCaller = () => controller.abort(signal?.reason)

      signal?.addEventListener('abort', abortFromCaller, { once: true })
      active.current = controller
      setPending(true)
      try {
        const result = await pickDocuments({
          ...options,
          signal: controller.signal,
        })

        if (result.status !== 'picked') {
          return controller.signal.aborted ? { status: 'cancelled' } : result
        }

        const attachments = Array.from(new Set(result.attachments))

        if (attachments.length === 0) {
          return { status: 'cancelled' }
        }

        const reason = controller.signal.aborted
          ? undefined
          : rejectSelection(attachments, limits)

        if (reason || controller.signal.aborted) {
          await releaseAll(attachments)

          return reason && !controller.signal.aborted
            ? { status: 'rejected', reason }
            : { status: 'cancelled' }
        }

        return { status: 'picked', attachments }
      } catch (error) {
        if (
          controller.signal.aborted &&
          (error === controller.signal.reason || isAbortError(error))
        ) {
          return { status: 'cancelled' }
        }

        throw error
      } finally {
        signal?.removeEventListener('abort', abortFromCaller)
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
