### Reveal images, video posters, and runtime fonts together

Use `<BlockingImages sources={[before, after]}>` to load both images in
parallel and reveal a comparison together. `BlockingBackgroundImage` gates
a decorative background, `BlockingVideoPoster` gates a web player on its
poster, and `BlockingFonts` waits for runtime fonts.

Use `preloadImage(src)` or `preloadFonts(fonts)` to start loading ahead of a
reveal. Call `resetImageError(src)` or `resetFontErrors(fonts)` before resetting
an Error Boundary to retry a failed load. In the browser, image gates wait for
decoding.
