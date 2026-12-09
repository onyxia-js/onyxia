import { Gestures, useGesture } from 'one/gestures'
import { useRef } from 'react'
import {
  constrainCrop,
  containFrame,
  dragCrop,
  fromNaturalCrop,
} from './geometry.ts'

import type {
  CropTargetProps,
  CropHandle,
  ImageCropEditor,
  PixelCrop,
  UseImageCropOptions,
} from './types.ts'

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

  const disabled = !!props.disabled || !frame.width || !frame.height

  function adjust(
    start: PixelCrop,
    handle: CropHandle,
    x: number,
    y: number,
    done: boolean,
  ) {
    if (disabled) {
      return
    }

    const next = dragCrop(
      start,
      handle,
      (x * natural.width) / frame.width,
      (y * natural.height) / frame.height,
      natural,
      props,
    )

    props.onChange(next)
    if (done) {
      props.onComplete?.(next)
    }
  }

  return {
    frame,
    selection: display,
    targets: {
      move: useTarget('move', crop, disabled, configuration, adjust),
      nw: useTarget('nw', crop, disabled, configuration, adjust),
      n: useTarget('n', crop, disabled, configuration, adjust),
      ne: useTarget('ne', crop, disabled, configuration, adjust),
      e: useTarget('e', crop, disabled, configuration, adjust),
      se: useTarget('se', crop, disabled, configuration, adjust),
      s: useTarget('s', crop, disabled, configuration, adjust),
      sw: useTarget('sw', crop, disabled, configuration, adjust),
      w: useTarget('w', crop, disabled, configuration, adjust),
    },
    getHandleFrame(handle, size = 20) {
      const x =
        display.x +
        display.width *
          (handle.includes('w') ? 0 : handle.includes('e') ? 1 : 0.5)

      const y =
        display.y +
        display.height *
          (handle.includes('n') ? 0 : handle.includes('s') ? 1 : 0.5)

      const width = Math.min(size, frame.width)
      const height = Math.min(size, frame.height)

      return {
        x: Math.max(0, Math.min(x - width / 2, frame.width - width)),
        y: Math.max(0, Math.min(y - height / 2, frame.height - height)),
        width,
        height,
      }
    },
  }
}

function useTarget(
  handle: CropHandle,
  crop: PixelCrop,
  disabled: boolean,
  configuration: string,
  adjust: (
    start: PixelCrop,
    handle: CropHandle,
    x: number,
    y: number,
    done: boolean,
  ) => void,
): CropTargetProps {
  const start = useRef<{
    crop: PixelCrop
    x: number
    y: number
    configuration: string
  } | null>(null)

  const ref = useGesture(
    Gestures.pan({
      enabled: !disabled,
      onBegin: ({ windowX, windowY }) => {
        start.current = { crop, x: windowX, y: windowY, configuration }
      },
      onChange: ({ windowX, windowY }) => {
        const origin = start.current

        if (origin?.configuration === configuration) {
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
        if (success && origin?.configuration === configuration) {
          adjust(
            origin.crop,
            handle,
            windowX - origin.x,
            windowY - origin.y,
            true,
          )
        }
      },
    }),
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
        adjust(crop, handle, x, y, true)
      }
    },
  }
}
