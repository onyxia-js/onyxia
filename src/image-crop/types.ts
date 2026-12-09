import type { JSX } from 'one/jsx'

/** Crop rectangle expressed in pixels or percentages of its reference image. */
export type Crop = PixelCrop | PercentCrop

/** Rectangle in image-local pixels. */
export type PixelCrop = ImageFrame & {
  /** Pixel unit discriminator. */
  unit: 'px'
}

/** Rectangle in percentages of the corresponding image axes. */
export type PercentCrop = ImageFrame & {
  /** Percentage unit discriminator. */
  unit: '%'
}

/** Width and height of an image or viewport. */
export interface Size {
  /** Horizontal extent. */
  width: number
  /** Vertical extent. */
  height: number
}

/** Rectangle with an origin and dimensions. */
export interface ImageFrame extends Size {
  /** Horizontal offset from the top-left origin. */
  x: number
  /** Vertical offset from the top-left origin. */
  y: number
}

/** Move target or compass direction of a resize handle. */
export type CropHandle =
  | 'move'
  | 'n'
  | 'ne'
  | 'e'
  | 'se'
  | 's'
  | 'sw'
  | 'w'
  | 'nw'

/** Geometry limits in the same pixel space as the reference image. */
export interface CropConstraints {
  /** Fixed width-to-height ratio. Omit for free resizing. */
  aspect?: number
  /** Minimum width. */
  minWidth?: number
  /** Minimum height. */
  minHeight?: number
  /** Maximum width. */
  maxWidth?: number
  /** Maximum height. */
  maxHeight?: number
}

/** Inputs to the headless crop editor. Size limits use original-image pixels. */
export interface UseImageCropOptions extends CropConstraints {
  /** Original image width in pixels. Use zero until dimensions are known. */
  imageWidth: number
  /** Original image height in pixels. Use zero until dimensions are known. */
  imageHeight: number
  /** Fixed viewport width in layout units. */
  width: number
  /** Fixed viewport height in layout units. */
  height: number
  /** Selection in original-image pixels or percentages of the original image. */
  crop: Crop
  /** Receives each proposed selection in original-image pixels, which may be fractional. */
  onChange: (crop: PixelCrop) => void
  /** Receives the final proposal after a successful drag or keyboard step. */
  onComplete?: (crop: PixelCrop) => void
  /** Receives the starting crop when an active drag is cancelled that emitted changes. Configuration changes discard the drag. */
  onCancel?: (start: PixelCrop) => void
  /** Disables drag and keyboard interaction. */
  disabled?: boolean
  /** Change when replacing the image to discard any active gesture on the previous source. */
  sourceKey?: string
  /** Change with an app-driven crop reset to discard pending and active drags without restoring their starting rectangles. */
  resetKey?: string | number
}

/** Bindings for a One button that moves or resizes the selection. */
export type CropTargetProps = Pick<
  JSX.IntrinsicElements['button'],
  | 'ref'
  | 'type'
  | 'aria-label'
  | 'disabled'
  | 'onPointerDown'
  | 'onKeyDown'
  | 'style'
>

/** Crop state and commands for controls outside the image viewport. */
export interface ImageCropActions {
  /** Current constrained selection in original-image pixels, including before the first edit. */
  pixelCrop: PixelCrop
  /** Whether editing is disabled or the viewport has no usable image area. */
  disabled: boolean
  /** Cancel an active drag and return whether there was one to cancel. */
  cancelDrag: () => boolean
  /** Propose and complete an edit using original-image pixel deltas. Ignored while disabled or dragging. */
  nudge: (handle: CropHandle, dx: number, dy: number) => void
}

/** Geometry and input bindings for a custom crop editor. */
export interface ImageCropEditor extends ImageCropActions {
  /** Contain-fit image rectangle relative to the viewport. */
  frame: ImageFrame
  /** Constrained selection in layout units relative to the image frame. */
  selection: ImageFrame
  /** Button bindings by handle. Spread onto whichever targets you render. */
  targets: Record<CropHandle, CropTargetProps>
  /** Place a square handle inside the image frame, using a 20-layout-unit default. */
  getHandleFrame: (
    handle: Exclude<CropHandle, 'move'>,
    size?: number,
  ) => ImageFrame
}
