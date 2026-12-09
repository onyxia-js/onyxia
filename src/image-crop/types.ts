/** Crop rectangle expressed in pixels or percentages of its reference image. */
export type Crop = PixelCrop | PercentCrop;

/** Rectangle in image-local pixels. */
export type PixelCrop = ImageFrame & {
  /** Pixel unit discriminator. */
  unit: "px";
};

/** Rectangle in percentages of the corresponding image axes. */
export type PercentCrop = ImageFrame & {
  /** Percentage unit discriminator. */
  unit: "%";
};

/** Width and height of an image or viewport. */
export interface Size {
  /** Horizontal extent. */
  width: number;
  /** Vertical extent. */
  height: number;
}

/** Rectangle with an origin and dimensions. */
export interface ImageFrame extends Size {
  /** Horizontal offset from the top-left origin. */
  x: number;
  /** Vertical offset from the top-left origin. */
  y: number;
}

/** Move target or compass direction of a resize handle. */
export type CropHandle =
  | "move"
  | "n"
  | "ne"
  | "e"
  | "se"
  | "s"
  | "sw"
  | "w"
  | "nw";

/** Geometry limits in the same pixel space as the reference image. */
export interface CropConstraints {
  /** Fixed width-to-height ratio. Omit for free resizing. */
  aspect?: number;
  /** Minimum width. */
  minWidth?: number;
  /** Minimum height. */
  minHeight?: number;
  /** Maximum width. */
  maxWidth?: number;
  /** Maximum height. */
  maxHeight?: number;
}
