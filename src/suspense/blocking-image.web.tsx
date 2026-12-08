import type { JSX } from "one/jsx";
import { use, useSyncExternalStore } from "react";

/** Attributes for an image that blocks its Suspense boundary on the web. */
export interface BlockingImageProps
  extends Pick<
    JSX.IntrinsicElements["img"],
    "className" | "style" | "width" | "height"
  > {
  /** A single image URL. The browser resolves relative URLs against the document. */
  src: string;
  /** Accessible image description, or an empty string for a decorative image. */
  alt: string;
}

interface BrowserEnvironment {
  document: { readonly baseURI: string };
  Image: new () => { src: string; decode(): Promise<void> };
}

const decodedImages = new Map<string, Promise<string>>();

function decodedSource(src: string): Promise<string> {
  const browser = globalThis as unknown as BrowserEnvironment;
  const url = new URL(src, browser.document.baseURI).href;
  let decoded = decodedImages.get(url);
  if (!decoded) {
    const image = new browser.Image();
    image.src = url;
    decoded = image.decode().then(() => url);
    decodedImages.set(url, decoded);
  }
  return decoded;
}

const subscribe = () => () => {};
const clientSnapshot = () => true;
const serverSnapshot = () => false;

/**
 * Wait for a browser image to decode before revealing the nearest React
 * Suspense boundary. A failed decode reaches the nearest Error Boundary.
 * Server rendering emits a normal image so it can load before hydration.
 */
export function BlockingImage({ src, alt, ...props }: BlockingImageProps) {
  const client = useSyncExternalStore(
    subscribe,
    clientSnapshot,
    serverSnapshot,
  );
  const source = client ? use(decodedSource(src)) : src;
  return <img {...props} src={source} alt={alt} />;
}
