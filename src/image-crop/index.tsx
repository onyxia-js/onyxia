import { Gestures, useGesture } from "one/gestures";
import { Fragment, useRef } from "react";
import {
  constrainCrop,
  containFrame,
  dragCrop,
  fromNaturalCrop,
} from "./geometry.ts";
import type { Crop, CropConstraints, CropHandle, PixelCrop } from "./types.ts";

/** A controlled crop rectangle over a contain-fitted image. */
export interface ImageCropProps extends CropConstraints {
  /** Image URI. */
  src: string;
  /** Alternative text for the image. */
  alt: string;
  /** Original image width in pixels. */
  imageWidth: number;
  /** Original image height in pixels. */
  imageHeight: number;
  /** Fixed viewport width in layout units. */
  width: number;
  /** Fixed viewport height in layout units. */
  height: number;
  /** Selection in original-image pixels or percentages of the original image. */
  crop: Crop;
  /** Receives each proposed selection in original-image pixels, which may be fractional. */
  onChange: (crop: PixelCrop) => void;
  /** Receives the final proposal after a successful drag or keyboard step. */
  onComplete?: (crop: PixelCrop) => void;
  /** Disables drag and keyboard interaction. */
  disabled?: boolean;
  /** Displays a rule-of-thirds grid. */
  ruleOfThirds?: boolean;
}

const handles = ["nw", "n", "ne", "e", "se", "s", "sw", "w"] as const;

interface TargetProps {
  handle: CropHandle;
  style: One.CSSProperties;
  crop: PixelCrop;
  disabled?: boolean;
  adjust: (
    start: PixelCrop,
    handle: CropHandle,
    x: number,
    y: number,
    done: boolean,
  ) => void;
}

function Target({ handle, style, crop, disabled, adjust }: TargetProps) {
  const start = useRef<{ crop: PixelCrop; x: number; y: number } | null>(null);
  const ref = useGesture(
    Gestures.pan({
      enabled: !disabled,
      onBegin: ({ windowX, windowY }) => {
        start.current = { crop, x: windowX, y: windowY };
      },
      onChange: ({ windowX, windowY }) => {
        const origin = start.current;
        if (origin)
          adjust(
            origin.crop,
            handle,
            windowX - origin.x,
            windowY - origin.y,
            false,
          );
      },
      onFinalize: ({ windowX, windowY }, success) => {
        const origin = start.current;
        start.current = null;
        if (success && origin)
          adjust(
            origin.crop,
            handle,
            windowX - origin.x,
            windowY - origin.y,
            true,
          );
      },
    }),
  );

  return (
    <button
      ref={ref}
      type="button"
      aria-label={handle === "move" ? "Move crop" : `Resize crop ${handle}`}
      disabled={disabled}
      // Preserve focus during a drag. One cancels web pans on blur.
      onPointerDown={(event) => event.preventDefault()}
      style={{
        position: "absolute",
        padding: 0,
        boxSizing: "border-box",
        touchAction: "none",
        ...style,
      }}
      onKeyDown={(event) => {
        const step = event.shiftKey ? 10 : 1;
        const x =
          event.key === "ArrowLeft"
            ? -step
            : event.key === "ArrowRight"
              ? step
              : 0;
        const y =
          event.key === "ArrowUp"
            ? -step
            : event.key === "ArrowDown"
              ? step
              : 0;
        if (x || y) {
          event.preventDefault();
          adjust(crop, handle, x, y, true);
        }
      }}
    />
  );
}

/** Render a selection editor whose callbacks return original-image pixel rectangles. */
export function ImageCrop(props: ImageCropProps) {
  const natural = { width: props.imageWidth, height: props.imageHeight };
  const frame = containFrame(props, natural);
  const crop = constrainCrop(props.crop, natural, props);
  const display = fromNaturalCrop(crop, natural, frame);
  // Remount recognizers when their coordinate space or constraints change.
  const configuration = JSON.stringify([
    props.src,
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
  ]);

  function adjust(
    start: PixelCrop,
    handle: CropHandle,
    x: number,
    y: number,
    done: boolean,
  ) {
    if (props.disabled) return;
    const next = dragCrop(
      start,
      handle,
      (x * natural.width) / frame.width,
      (y * natural.height) / frame.height,
      natural,
      props,
    );
    props.onChange(next);
    if (done) props.onComplete?.(next);
  }

  return (
    <div
      style={{
        position: "relative",
        width: props.width,
        height: props.height,
        flexShrink: 0,
        backgroundColor: "#171717",
      }}
    >
      {frame.width > 0 && frame.height > 0 && (
        <div
          key={configuration}
          style={{
            position: "absolute",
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
              display: "block",
              width: frame.width,
              height: frame.height,
            }}
          />
          <Target
            handle="move"
            crop={crop}
            adjust={adjust}
            disabled={props.disabled}
            style={{
              left: display.x,
              top: display.y,
              width: display.width,
              height: display.height,
              border: "2px solid white",
              backgroundColor: "rgba(255,255,255,0.12)",
            }}
          />
          {props.ruleOfThirds &&
            [1 / 3, 2 / 3].map((fraction) => (
              <Fragment key={fraction}>
                <div
                  style={{
                    position: "absolute",
                    pointerEvents: "none",
                    left: display.x + display.width * fraction,
                    top: display.y,
                    width: 1,
                    height: display.height,
                    backgroundColor: "white",
                  }}
                />
                <div
                  style={{
                    position: "absolute",
                    pointerEvents: "none",
                    left: display.x,
                    top: display.y + display.height * fraction,
                    width: display.width,
                    height: 1,
                    backgroundColor: "white",
                  }}
                />
              </Fragment>
            ))}
          {handles.map((handle) => {
            const x =
              display.x +
              display.width *
                (handle.includes("w") ? 0 : handle.includes("e") ? 1 : 0.5);
            const y =
              display.y +
              display.height *
                (handle.includes("n") ? 0 : handle.includes("s") ? 1 : 0.5);
            const width = Math.min(20, frame.width);
            const height = Math.min(20, frame.height);
            return (
              <Target
                key={handle}
                handle={handle}
                crop={crop}
                adjust={adjust}
                disabled={props.disabled}
                style={{
                  left: Math.max(
                    0,
                    Math.min(x - width / 2, frame.width - width),
                  ),
                  top: Math.max(
                    0,
                    Math.min(y - height / 2, frame.height - height),
                  ),
                  width,
                  height,
                  border: "1px solid #333",
                  backgroundColor: "white",
                }}
              />
            );
          })}
        </div>
      )}
    </div>
  );
}

/** Crop geometry and coordinate conversions. */
export {
  constrainCrop,
  containFrame,
  convertToPercentCrop,
  convertToPixelCrop,
  dragCrop,
  fromNaturalCrop,
  toNaturalCrop,
} from "./geometry.ts";
/** Coordinate, handle and constraint types for crop geometry. */
export type {
  Crop,
  CropConstraints,
  CropHandle,
  ImageFrame,
  PercentCrop,
  PixelCrop,
  Size,
} from "./types.ts";
