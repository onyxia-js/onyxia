import * as OneApp from "one";
import type { JSX } from "one/jsx";
import { use, useSyncExternalStore } from "react";

/** Attributes for an image that blocks its Suspense boundary on the client. */
export interface BlockingImageProps
  extends Pick<
    JSX.IntrinsicElements["img"],
    "className" | "style" | "width" | "height"
  > {
  /** A single image URL. Use an absolute URL or a root-relative asset path. */
  src: string;
  /** Accessible image description, or an empty string for a decorative image. */
  alt: string;
}

const imageLoads = new Map<string, ReturnType<typeof OneApp.getImageSize>>();

function loadImage(src: string) {
  let load = imageLoads.get(src);
  if (!load) {
    load = OneApp.getImageSize(src);
    imageLoads.set(src, load);
  }
  return load;
}

const subscribe = () => () => {};
const clientSnapshot = () => typeof OneApp.getImageSize === "function";
const serverSnapshot = () => false;

/**
 * Wait for One to load the image before revealing the nearest React
 * Suspense boundary. A failed load reaches the nearest Error Boundary.
 * Server rendering emits a normal image so it can load before hydration.
 */
export function BlockingImage({ src, alt, ...props }: BlockingImageProps) {
  const client = useSyncExternalStore(
    subscribe,
    clientSnapshot,
    serverSnapshot,
  );
  if (client) use(loadImage(src));
  return <img {...props} src={src} alt={alt} />;
}
