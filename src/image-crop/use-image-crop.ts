import { Gestures, useGesture } from "one/gestures";
import { useCallback, useLayoutEffect, useRef } from "react";
import {
  constrainCrop,
  containFrame,
  dragCrop,
  fromNaturalCrop,
} from "./geometry.ts";
import type {
  CropTargetProps,
  CropHandle,
  ImageCropEditor,
  PixelCrop,
  UseImageCropOptions,
} from "./types.ts";

type DragOrigin = {
  crop: PixelCrop;
  x: number;
  y: number;
  changed: boolean;
};

/** Compute crop layout and provide drag and keyboard bindings without rendering any elements. */
export function useImageCrop(props: UseImageCropOptions): ImageCropEditor {
  const natural = { width: props.imageWidth, height: props.imageHeight };
  const frame = containFrame(props, natural);
  const crop = constrainCrop(props.crop, natural, props);
  const display = fromNaturalCrop(crop, natural, frame);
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
  ]);

  const active = useRef<DragOrigin | null>(null);
  // biome-ignore lint/correctness/useExhaustiveDependencies: Discard active input whenever the committed crop configuration changes.
  useLayoutEffect(() => {
    active.current = null;
  }, [configuration]);

  const disabled = !!props.disabled || !frame.width || !frame.height;

  function adjust(
    start: PixelCrop,
    handle: CropHandle,
    x: number,
    y: number,
    done: boolean,
  ) {
    if (disabled) return;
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

  return {
    frame,
    selection: display,
    pixelCrop: crop,
    targets: {
      move: useTarget("move", crop, disabled, active, adjust, props.onCancel),
      nw: useTarget("nw", crop, disabled, active, adjust, props.onCancel),
      n: useTarget("n", crop, disabled, active, adjust, props.onCancel),
      ne: useTarget("ne", crop, disabled, active, adjust, props.onCancel),
      e: useTarget("e", crop, disabled, active, adjust, props.onCancel),
      se: useTarget("se", crop, disabled, active, adjust, props.onCancel),
      s: useTarget("s", crop, disabled, active, adjust, props.onCancel),
      sw: useTarget("sw", crop, disabled, active, adjust, props.onCancel),
      w: useTarget("w", crop, disabled, active, adjust, props.onCancel),
    },
    getHandleFrame(handle, size = 20) {
      const x =
        display.x +
        display.width *
          (handle.includes("w") ? 0 : handle.includes("e") ? 1 : 0.5);
      const y =
        display.y +
        display.height *
          (handle.includes("n") ? 0 : handle.includes("s") ? 1 : 0.5);
      const hitSize = Number.isFinite(size) ? Math.max(0, size) : 20;
      const width = Math.min(hitSize, frame.width);
      const height = Math.min(hitSize, frame.height);
      return {
        x: Math.max(0, Math.min(x - width / 2, frame.width - width)),
        y: Math.max(0, Math.min(y - height / 2, frame.height - height)),
        width,
        height,
      };
    },
  };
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
  onCancel: UseImageCropOptions["onCancel"],
): CropTargetProps {
  const start = useRef<DragOrigin | null>(null);
  const gestureRef = useGesture(
    Gestures.pan({
      enabled: !disabled,
      onBegin: ({ windowX, windowY }) => {
        start.current = { crop, x: windowX, y: windowY, changed: false };
      },
      onStart: () => {
        active.current ??= start.current;
      },
      onChange: ({ windowX, windowY }) => {
        const origin = start.current;
        if (origin && active.current === origin) {
          origin.changed = true;
          adjust(
            origin.crop,
            handle,
            windowX - origin.x,
            windowY - origin.y,
            false,
          );
        }
      },
      onFinalize: ({ windowX, windowY }, success) => {
        const origin = start.current;
        start.current = null;
        if (!origin || active.current !== origin) return;
        active.current = null;
        if (success) {
          adjust(
            origin.crop,
            handle,
            windowX - origin.x,
            windowY - origin.y,
            true,
          );
        } else if (origin.changed) {
          onCancel?.(origin.crop);
        }
      },
    }),
  );

  const ref = useCallback(
    (element: Parameters<typeof gestureRef>[0]) => {
      const cleanup = gestureRef(element);
      if (!element) {
        if (active.current === start.current) active.current = null;
        start.current = null;
        return;
      }
      return () => {
        if (active.current === start.current) active.current = null;
        start.current = null;
        if (typeof cleanup === "function") cleanup();
        else gestureRef(null);
      };
    },
    [active, gestureRef],
  );

  return {
    ref,
    type: "button",
    "aria-label": handle === "move" ? "Move crop" : `Resize crop ${handle}`,
    disabled,
    // Preserve focus during a drag. One cancels web pans on blur.
    onPointerDown: (event) => event.preventDefault(),
    style: { touchAction: "none" },
    onKeyDown: (event) => {
      const step = event.shiftKey ? 10 : 1;
      const x =
        event.key === "ArrowLeft"
          ? -step
          : event.key === "ArrowRight"
            ? step
            : 0;
      const y =
        event.key === "ArrowUp" ? -step : event.key === "ArrowDown" ? step : 0;
      if (x || y) {
        event.preventDefault();
        if (!active.current) adjust(crop, handle, x, y, true);
      }
    },
  };
}
