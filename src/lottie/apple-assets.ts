// Lottie's native image provider reads embedded image bytes synchronously.
// Resolve network references before mounting so playback never waits on I/O.
export async function embedAppleImages(
  composition: Record<string, unknown>,
  signal: AbortSignal,
) {
  if (!Array.isArray(composition.assets)) {
    return
  }

  const requests = new Map<string, Promise<string>>()
  const requestSignal = AbortSignal.any([signal, AbortSignal.timeout(15000)])

  await Promise.all(
    composition.assets.map(async (asset) => {
      if (
        !asset ||
        typeof asset.p !== 'string' ||
        asset.p.startsWith('data:') ||
        Array.isArray(asset.layers)
      ) {
        return
      }

      const url = new URL((asset.u ?? '') + asset.p)

      if (url.protocol !== 'https:' && url.protocol !== 'http:') {
        throw new Error(
          'Lottie image assets require an HTTP URL or embedded image data.',
        )
      }

      let request = requests.get(url.href)

      if (!request) {
        request = fetch(url, { signal: requestSignal }).then(
          async (response) => {
            if (!response.ok) {
              throw new Error(
                `Lottie image request failed (HTTP ${response.status}).`,
              )
            }

            return `data:application/octet-stream;base64,${Buffer.from(await response.arrayBuffer()).toString('base64')}`
          },
        )

        requests.set(url.href, request)
      }

      asset.p = await request
      asset.u = ''
      asset.e = 1
    }),
  )
}
