import { platform } from 'one'
import { Gestures, useGesture } from 'one/gestures'
import { useCallback, useEffect, useLayoutEffect, useRef } from 'react'
import {
  constrainCrop,
  containFrame,
  dragCrop,
  fromNaturalCrop,
} from './geometry.ts'

import { getCropHandleFrame } from './target-layout.ts'
import type {
  CropHandle,
  CropTargetProps,
  ImageCropEditor,
  PixelCrop,
  UseImageCropOptions,
} from './types.ts'

type DragOrigin = {
  crop: PixelCrop
  x: number
  y: number
  changed: boolean
}

/** Compute crop layout and provide drag and keyboard bindings without rendering any elements. */
export function useImageCrop(props: UseImageCropOptions): ImageCropEditor {
  const natural = { width: props.imageWidth, height: props.imageHeight }
  const frame = containFrame(props, natural)
  const crop = constrainCrop(props.crop, natural, props)
  const display = fromNaturalCrop(crop, natural, frame)
  // A drag belongs to the image, coordinate space, and limits it began with.
  const configuration = JSON.stringify([
    props.sourceKey,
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

  const active = useRef<DragOrigin | null>(null)

  useLayoutEffect(() => {
    active.current = null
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
    const origin = active.current

    if (!origin) {
      return false
    }

    active.current = null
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
      move: useTarget('move', crop, disabled, active, adjust, cancelDrag),
      nw: useTarget('nw', crop, disabled, active, adjust, cancelDrag),
      n: useTarget('n', crop, disabled, active, adjust, cancelDrag),
      ne: useTarget('ne', crop, disabled, active, adjust, cancelDrag),
      e: useTarget('e', crop, disabled, active, adjust, cancelDrag),
      se: useTarget('se', crop, disabled, active, adjust, cancelDrag),
      s: useTarget('s', crop, disabled, active, adjust, cancelDrag),
      sw: useTarget('sw', crop, disabled, active, adjust, cancelDrag),
      w: useTarget('w', crop, disabled, active, adjust, cancelDrag),
    },
    nudge(handle, dx, dy) {
      if (!active.current) {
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
  active: { current: DragOrigin | null },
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
        start.current = { crop, x: windowX, y: windowY, changed: false }
      },
      onStart: () => {
        active.current ??= start.current
      },
      onChange: ({ windowX, windowY }) => {
        const origin = start.current

        if (origin && active.current === origin) {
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
        if (!origin || active.current !== origin) {
          return
        }

        if (!success) {
          cancelDrag()
          return
        }

        active.current = null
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
        if (active.current === start.current) {
          active.current = null
        }

        start.current = null
        return
      }

      return () => {
        if (active.current === start.current) {
          active.current = null
        }

        start.current = null
        if (typeof cleanup === 'function') {
          cleanup()
        } else {
          gestureRef(null)
        }
      }
    },
    [active, gestureRef],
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
        if (!active.current) {
          adjust(crop, handle, x, y, true)
        }
      }
    },
  }
}
