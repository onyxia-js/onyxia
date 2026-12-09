import * as OneApp from "one";
import { use, useSyncExternalStore } from "react";

type ImageLoad = {
  promise: Promise<void>;
  failed: boolean;
  expiry?: ReturnType<typeof setTimeout>;
};

const cacheLifetime = 5 * 60 * 1000;
const imageLoads = new Map<string, ImageLoad>();

// Only browsers expose an Image constructor with HTML image decoding.
const { Image: BrowserImage } = globalThis as typeof globalThis & {
  Image?: new () => { src: string; decode?: () => Promise<void> };
};

function canLoadImages() {
  if (OneApp.platform === "web") return typeof BrowserImage === "function";
  return typeof OneApp.getImageSize === "function";
}

async function loadImage(src: string) {
  if (OneApp.platform === "web" && BrowserImage) {
    const image = new BrowserImage();
    if (typeof image.decode === "function") {
      image.src = src;
      await image.decode();
      return;
    }
  }
  await OneApp.getImageSize(src);
}

function getImageLoad(src: string) {
  const existing = imageLoads.get(src);
  if (existing) return existing.promise;

  const load: ImageLoad = { promise: loadImage(src), failed: false };
  imageLoads.set(src, load);

  // Start expiration after settlement so a slow request remains shared.
  function scheduleExpiry() {
    load.expiry = setTimeout(() => imageLoads.delete(src), cacheLifetime);
  }
  void load.promise.then(scheduleExpiry, () => {
    load.failed = true;
    scheduleExpiry();
  });
  return load.promise;
}

/**
 * Start loading an image into the cache shared by BlockingImage and
 * BlockingImages. The promise rejects on failure. On the server and on
 * hosts without image loading support, the promise resolves immediately.
 */
export function preloadImage(src: string): Promise<void> {
  return canLoadImages() ? getImageLoad(src) : Promise.resolve();
}

/**
 * Clear a cached image failure so the same URL can load again. Call this
 * before resetting the Error Boundary that caught the failure.
 */
export function resetImageError(src: string): void {
  const load = imageLoads.get(src);
  if (load?.failed) {
    clearTimeout(load.expiry);
    imageLoads.delete(src);
  }
}

const subscribe = () => () => {};
const serverSnapshot = () => false;

export function useImagesReady(sources: readonly string[]) {
  const client = useSyncExternalStore(subscribe, canLoadImages, serverSnapshot);
  if (client) {
    // Start every request before reading the first promise that can suspend.
    const loads = sources.map(getImageLoad);
    for (const load of loads) use(load);
  }
}
