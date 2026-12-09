import type { VideoSurfaceProps } from "./host-types.ts";

type PosterProps = Pick<VideoSurfaceProps, "fit" | "label" | "style"> & {
  src: string;
};

export function Poster({ src, fit, label, style }: PosterProps) {
  return (
    <img
      src={src}
      alt={label}
      style={{
        display: "block",
        width: "100%",
        height: "100%",
        objectFit: fit,
        ...style,
      }}
    />
  );
}
