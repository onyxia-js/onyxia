import { cornerOptionsToBorderRadius } from "@lisse/core";
import { generateClipPath, type SmoothCornerOptions } from "@lisse/core/path";
import type { JSX } from "one/jsx";
import { useEffect, useRef, useState } from "react";

export type { SmoothCornerOptions } from "@lisse/core/path";

export type SmoothCornersProps = Omit<JSX.IntrinsicElements["div"], "ref"> & {
  corners: SmoothCornerOptions;
};

/** A div that clips its background and children to smooth corners as it resizes. */
export function SmoothCorners({
  corners,
  style,
  ...props
}: SmoothCornersProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<{ width: number; height: number }>();

  useEffect(() => {
    const element = ref.current;
    if (!element || typeof ResizeObserver === "undefined") return;

    const observer = new ResizeObserver(([entry]) => {
      const box = entry?.borderBoxSize?.[0];
      if (!box) return;
      const { inlineSize: width, blockSize: height } = box;

      setSize((previous) =>
        previous?.width === width && previous.height === height
          ? previous
          : { width, height },
      );
    });
    observer.observe(element, { box: "border-box" });
    return () => observer.disconnect();
  }, []);

  const clipPath =
    size && size.width > 0 && size.height > 0
      ? generateClipPath(size.width, size.height, corners)
      : undefined;

  return (
    <div
      {...props}
      ref={ref}
      style={{
        ...style,
        borderRadius: clipPath
          ? undefined
          : cornerOptionsToBorderRadius(corners),
        overflow: clipPath ? style?.overflow : "hidden",
        clipPath,
      }}
    />
  );
}
