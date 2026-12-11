import { platform } from 'one'
import { Gestures, useGesture } from 'one/gestures'
import { useCallback, useEffect, useLayoutEffect, useRef } from 'react'
import {
  constrainCrop,
  containFrame,
  dragCrop,
  fromNaturalCrop,
} from 'onyxia/image-crop/geometry.js'

import { getCropHandleFrame } from 'onyxia/image-crop/target-layout.js'
import type {
  CropHandle,
  CropTargetProps,
  ImageCropEditor,
  PixelCrop,
  UseImageCropOptions,
} from 'onyxia/image-crop/types.js'

type DragOrigin = {
  crop: PixelCrop
  x: number
  y: number
  changed: boolean
  generation: number
}

type DragState = { origin: DragOrigin | null; generation: number }

/**
 * Compute crop layout and provide drag and keyboard bindings without rendering any elements.
 *
 * @featured
 */
export function useImageCrop(props: UseImageCropOptions): ImageCropEditor {
  const natural = { width: props.imageWidth, height: props.imageHeight }
  const frame = containFrame(props, natural)
  const crop = constrainCrop(props.crop, natural, props)
  const display = fromNaturalCrop(crop, natural, frame)
  // A drag belongs to the image, coordinate space, and limits it began with.
  const configuration = JSON.stringify([
    props.sourceKey,
    props.resetKey,
    props.imageWidth,
    props.imageHeight,
    props.width,
    props.height,
    props.aspect,
    props.minWidth,
    props.minHeight,
    props.maxWidth,
    props.maxHeight,
    props.disabled,
  ])

  const drag = useRef<DragState>({ origin: null, generation: 0 })

  useLayoutEffect(() => {
    drag.current.origin = null
    drag.current.generation++
  }, [configuration])

  const disabled = !!props.disabled || !frame.width || !frame.height

  function propose(
    start: PixelCrop,
    handle: CropHandle,
    dx: number,
    dy: number,
    done: boolean,
  ) {
    if (disabled) {
      return
    }

    const next = dragCrop(start, handle, dx, dy, natural, props)

    props.onChange(next)
    if (done) {
      props.onComplete?.(next)
    }
  }

  function adjust(
    start: PixelCrop,
    handle: CropHandle,
    x: number,
    y: number,
    done: boolean,
  ) {
    propose(
      start,
      handle,
      (x * natural.width) / frame.width,
      (y * natural.height) / frame.height,
      done,
    )
  }

  const { onCancel } = props
  const cancelDrag = useCallback((): boolean => {
    const origin = drag.current.origin

    if (!origin) {
      return false
    }

    drag.current.origin = null
    if (origin.changed) {
      onCancel?.(origin.crop)
    }

    return true
  }, [onCancel])

  useEffect(() => {
    if (platform !== 'web') {
      return
    }

    // A pointer drag can start while keyboard focus is outside the crop editor.
    function cancelOnEscape(event: Event) {
      if ('key' in event && event.key === 'Escape' && cancelDrag()) {
        event.preventDefault()
        event.stopPropagation()
      }
    }

    document.addEventListener('keydown', cancelOnEscape, true)
    return () => document.removeEventListener('keydown', cancelOnEscape, true)
  }, [cancelDrag])

  return {
    frame,
    selection: display,
    pixelCrop: crop,
    disabled,
    cancelDrag,
    targets: {
      move: useTarget('move', crop, disabled, drag, adjust, cancelDrag),
      nw: useTarget('nw', crop, disabled, drag, adjust, cancelDrag),
      n: useTarget('n', crop, disabled, drag, adjust, cancelDrag),
      ne: useTarget('ne', crop, disabled, drag, adjust, cancelDrag),
      e: useTarget('e', crop, disabled, drag, adjust, cancelDrag),
      se: useTarget('se', crop, disabled, drag, adjust, cancelDrag),
      s: useTarget('s', crop, disabled, drag, adjust, cancelDrag),
      sw: useTarget('sw', crop, disabled, drag, adjust, cancelDrag),
      w: useTarget('w', crop, disabled, drag, adjust, cancelDrag),
    },
    nudge(handle, dx, dy) {
      if (!drag.current.origin) {
        propose(crop, handle, dx, dy, true)
      }
    },
    getHandleFrame(handle, size = 20) {
      return getCropHandleFrame(frame, display, handle, size)
    },
  }
}

function useTarget(
  handle: CropHandle,
  crop: PixelCrop,
  disabled: boolean,
  drag: { current: DragState },
  adjust: (
    start: PixelCrop,
    handle: CropHandle,
    x: number,
    y: number,
    done: boolean,
  ) => void,
  cancelDrag: () => boolean,
): CropTargetProps {
  const start = useRef<DragOrigin | null>(null)
  const gestureRef = useGesture(
    Gestures.pan({
      enabled: !disabled,
      maxPointers: 1,
      onBegin: ({ windowX, windowY }) => {
        start.current = {
          crop,
          x: windowX,
          y: windowY,
          changed: false,
          generation: drag.current.generation,
        }
      },
      onStart: () => {
        const pending = start.current

        if (pending?.generation === drag.current.generation) {
          drag.current.origin ??= pending
        }
      },
      onChange: ({ windowX, windowY }) => {
        const origin = start.current

        if (origin && drag.current.origin === origin) {
          origin.changed = true
          adjust(
            origin.crop,
            handle,
            windowX - origin.x,
            windowY - origin.y,
            false,
          )
        }
      },
      onFinalize: ({ windowX, windowY }, success) => {
        const origin = start.current

        start.current = null
        if (!origin || drag.current.origin !== origin) {
          return
        }

        if (!success) {
          cancelDrag()
          return
        }

        drag.current.origin = null
        adjust(
          origin.crop,
          handle,
          windowX - origin.x,
          windowY - origin.y,
          true,
        )
      },
    }),
  )

  const ref = useCallback(
    (element: Parameters<typeof gestureRef>[0]) => {
      const cleanup = gestureRef(element)

      if (!element) {
        if (drag.current.origin === start.current) {
          drag.current.origin = null
        }

        start.current = null
        return
      }

      return () => {
        if (drag.current.origin === start.current) {
          drag.current.origin = null
        }

        start.current = null
        if (typeof cleanup === 'function') {
          cleanup()
        } else {
          gestureRef(null)
        }
      }
    },
    [drag, gestureRef],
  )

  return {
    ref,
    type: 'button',
    'aria-label': handle === 'move' ? 'Move crop' : `Resize crop ${handle}`,
    disabled,
    // Preserve focus during a drag. One cancels web pans on blur.
    onPointerDown: (event) => event.preventDefault(),
    style: { touchAction: 'none' },
    onKeyDown: (event) => {
      if (event.key === 'Escape' && cancelDrag()) {
        event.preventDefault()
        event.stopPropagation()
        return
      }

      const step = event.shiftKey ? 10 : 1
      const x =
        event.key === 'ArrowLeft'
          ? -step
          : event.key === 'ArrowRight'
            ? step
            : 0

      const y =
        event.key === 'ArrowUp' ? -step : event.key === 'ArrowDown' ? step : 0

      if (x || y) {
        event.preventDefault()
        if (!drag.current.origin) {
          adjust(crop, handle, x, y, true)
        }
      }
    },
  }
}
