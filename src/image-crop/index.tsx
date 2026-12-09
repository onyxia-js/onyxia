import { Fragment, type ReactNode, useRef } from 'react'
import { getDefaultCropTargetLayout } from './target-layout.ts'
import type {
  CropHandle,
  ImageCropActions,
  ImageFrame,
  Size,
  UseImageCropOptions,
} from './types.ts'

import { useImageCrop } from './use-image-crop.ts'

/** Props for the ready-to-use crop editor. */
export interface ImageCropProps extends Omit<UseImageCropOptions, 'sourceKey'> {
  /** Identifier of the editor viewport. */
  id?: string
  /** Accessible name for the editor group. */
  'aria-label'?: string
  /** Image URI. */
  src: string
  /** Alternative text for the image. */
  alt: string
  /** Reports dimensions from the loaded image, including when the supplied dimensions are zero. */
  onImageLoad?: (size: Size) => void
  /** Reports a failure to display the current source. */
  onImageError?: (message: string) => void
  /** Displays a rule-of-thirds grid. */
  ruleOfThirds?: boolean
  /** Render app-owned controls after the viewport using this editor’s crop state and commands. */
  renderControls?: (actions: ImageCropActions) => ReactNode
  /** Accessible names for the default move and resize targets. */
  targetLabels?: Partial<Record<CropHandle, string>>
}

const handles = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'] as const

/** Render a selection editor whose callbacks return original-image pixel rectangles. */
export function ImageCrop(props: ImageCropProps) {
  const {
    frame,
    selection: display,
    targets,
    pixelCrop,
    disabled,
    cancelDrag,
    nudge,
  } = useImageCrop({
    ...props,
    sourceKey: props.src,
  })

  const layout = getDefaultCropTargetLayout(frame, display)
  const hasFrame = frame.width > 0 && frame.height > 0

  const viewport = (
    <fieldset
      id={props.id}
      aria-label={props['aria-label']}
      style={{
        position: 'relative',
        width: props.width,
        height: props.height,
        flexShrink: 0,
        margin: 0,
        padding: 0,
        border: 0,
        minWidth: 0,
        backgroundColor: '#171717',
      }}
    >
      <CropImage
        key={props.src}
        src={props.src}
        alt={props.alt}
        frame={hasFrame ? frame : undefined}
        onImageLoad={props.onImageLoad}
        onImageError={props.onImageError}
      />
      {hasFrame && (
        <div
          style={{
            position: 'absolute',
            left: frame.x,
            top: frame.y,
            width: frame.width,
            height: frame.height,
          }}
        >
          <button
            {...targets.move}
            aria-label={props.targetLabels?.move ?? targets.move['aria-label']}
            style={{
              ...targets.move.style,
              position: 'absolute',
              padding: 0,
              boxSizing: 'border-box',
              left: layout.move.x,
              top: layout.move.y,
              width: layout.move.width,
              height: layout.move.height,
              border: 0,
              backgroundColor: 'transparent',
            }}
          />
          <div
            aria-hidden="true"
            style={{
              position: 'absolute',
              pointerEvents: 'none',
              boxSizing: 'border-box',
              left: display.x,
              top: display.y,
              width: display.width,
              height: display.height,
              border: '2px solid white',
              backgroundColor: 'rgba(255,255,255,0.12)',
            }}
          />
          {props.ruleOfThirds &&
            [1 / 3, 2 / 3].map((fraction) => (
              <Fragment key={fraction}>
                <div
                  style={{
                    position: 'absolute',
                    pointerEvents: 'none',
                    left: display.x + display.width * fraction,
                    top: display.y,
                    width: 1,
                    height: display.height,
                    backgroundColor: 'white',
                  }}
                />
                <div
                  style={{
                    position: 'absolute',
                    pointerEvents: 'none',
                    left: display.x,
                    top: display.y + display.height * fraction,
                    width: display.width,
                    height: 1,
                    backgroundColor: 'white',
                  }}
                />
              </Fragment>
            ))}
          {handles.map((handle) => {
            const { x, y, width, height } = layout.resize(handle)

            return (
              <button
                key={handle}
                {...targets[handle]}
                aria-label={
                  props.targetLabels?.[handle] ?? targets[handle]['aria-label']
                }
                style={{
                  ...targets[handle].style,
                  position: 'absolute',
                  padding: 0,
                  boxSizing: 'border-box',
                  left: x,
                  top: y,
                  width,
                  height,
                  border: '1px solid #333',
                  backgroundColor: 'white',
                }}
              />
            )
          })}
        </div>
      )}
    </fieldset>
  )

  return (
    <>
      {viewport}
      {props.renderControls?.({ pixelCrop, disabled, cancelDrag, nudge })}
    </>
  )
}

function CropImage({
  src,
  alt,
  frame,
  onImageLoad,
  onImageError,
}: Pick<ImageCropProps, 'src' | 'alt' | 'onImageLoad' | 'onImageError'> & {
  frame?: ImageFrame
}) {
  const reported = useRef(false)

  function report(image: HTMLImageElement, loaded: boolean) {
    if (reported.current) {
      return
    }

    reported.current = true
    if (loaded) {
      onImageLoad?.({ width: image.naturalWidth, height: image.naturalHeight })
    } else {
      onImageError?.('Could not load image')
    }
  }

  return (
    <img
      src={src}
      alt={alt}
      ref={(image) => {
        // An SSR image may have loaded or failed before React attached events.
        if (image?.complete) {
          report(image, image.naturalWidth > 0)
        }
      }}
      onLoad={(event) => report(event.currentTarget, true)}
      onError={(event) => report(event.currentTarget, false)}
      style={{
        display: 'block',
        position: 'absolute',
        left: frame?.x ?? 0,
        top: frame?.y ?? 0,
        width: frame?.width ?? '100%',
        height: frame?.height ?? '100%',
        objectFit: frame ? 'fill' : 'contain',
        pointerEvents: 'none',
      }}
    />
  )
}

/** Crop geometry and coordinate conversions. */
export {
  constrainCrop,
  containFrame,
  convertToPercentCrop,
  convertToPixelCrop,
  createCenteredCrop,
  dragCrop,
  fromNaturalCrop,
  getCropPixelBounds,
  toNaturalCrop,
} from './geometry.ts'

/** Coordinate, handle and constraint types for crop geometry. */
export type {
  Crop,
  CropConstraints,
  CropHandle,
  CropTargetProps,
  ImageCropActions,
  ImageCropEditor,
  ImageFrame,
  PercentCrop,
  PixelCrop,
  Size,
  UseImageCropOptions,
} from './types.ts'

/** Headless crop geometry and interaction bindings. */
export { useImageCrop } from './use-image-crop.ts'
