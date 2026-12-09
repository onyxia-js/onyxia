### Preload, retry, and reveal images together

Use `preloadImage(src)` to start a shared load ahead of a reveal and
`resetImageError(src)` before resetting an Error Boundary to retry a failed URL.
Wrap a comparison in `<BlockingImages sources={[before, after]}>` to start both
loads in parallel and reveal the comparison together. On the web,
`BlockingImage` and `BlockingImages` wait for image decoding.
