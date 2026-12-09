import { Fragment } from 'react'
import type { UseImageCropOptions } from './types.ts'
import { useImageCrop } from './use-image-crop.ts'

/** Props for the ready-to-use crop editor. */
export interface ImageCropProps extends Omit<UseImageCropOptions, 'sourceKey'> {
  /** Image URI. */
  src: string
  /** Alternative text for the image. */
  alt: string
  /** Displays a rule-of-thirds grid. */
  ruleOfThirds?: boolean
}

const handles = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'] as const

/** Render a selection editor whose callbacks return original-image pixel rectangles. */
export function ImageCrop(props: ImageCropProps) {
  const {
    frame,
    selection: display,
    targets,
    getHandleFrame,
  } = useImageCrop({
    ...props,
    sourceKey: props.src,
  })

  return (
    <div
      style={{
        position: 'relative',
        width: props.width,
        height: props.height,
        flexShrink: 0,
        backgroundColor: '#171717',
      }}
    >
      {frame.width > 0 && frame.height > 0 && (
        <div
          style={{
            position: 'absolute',
            left: frame.x,
            top: frame.y,
            width: frame.width,
            height: frame.height,
          }}
        >
          <img
            src={props.src}
            alt={props.alt}
            style={{
              display: 'block',
              width: frame.width,
              height: frame.height,
            }}
          />
          <button
            {...targets.move}
            style={{
              ...targets.move.style,
              position: 'absolute',
              padding: 0,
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
            const { x, y, width, height } = getHandleFrame(handle)

            return (
              <button
                key={handle}
                {...targets[handle]}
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
    </div>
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
  ImageCropEditor,
  ImageFrame,
  PercentCrop,
  PixelCrop,
  Size,
  UseImageCropOptions,
} from './types.ts'

/** Headless crop geometry and interaction bindings. */
export { useImageCrop } from './use-image-crop.ts'
