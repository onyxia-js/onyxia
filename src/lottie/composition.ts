import type { LottieSource } from 'onyxia/lottie/types.js'

export async function loadComposition(
  source: LottieSource,
  signal: AbortSignal,
) {
  let json: unknown
  let base: string | undefined

  if ('url' in source) {
    const response = await fetch(source.url, {
      signal: AbortSignal.any([signal, AbortSignal.timeout(15000)]),
    })

    if (!response.ok) {
      throw new Error(`Lottie request failed (HTTP ${response.status}).`)
    }

    json = await response.json()
    base = response.url
  } else {
    json =
      typeof source.data === 'string'
        ? JSON.parse(source.data)
        : structuredClone(source.data)
  }

  if (!json || typeof json !== 'object') {
    throw new Error('Expected a Lottie JSON object.')
  }

  const composition = json as Record<string, unknown>
  const { fr, ip, op, w, h } = composition

  if (
    typeof fr !== 'number' ||
    !Number.isFinite(fr) ||
    fr <= 0 ||
    typeof ip !== 'number' ||
    !Number.isFinite(ip) ||
    typeof op !== 'number' ||
    !Number.isFinite(op) ||
    op - ip < 1 ||
    typeof w !== 'number' ||
    !Number.isFinite(w) ||
    w <= 0 ||
    typeof h !== 'number' ||
    !Number.isFinite(h) ||
    h <= 0 ||
    !Array.isArray(composition.layers)
  ) {
    throw new Error(
      'Invalid Lottie composition dimensions, timeline, or layers.',
    )
  }

  if (Array.isArray(composition.segments) && composition.segments.length) {
    throw new Error(
      'Split Lottie compositions are unsupported. Export a single JSON file.',
    )
  }

  if (base && Array.isArray(composition.assets)) {
    for (const asset of composition.assets) {
      if (asset && typeof asset.p === 'string' && !asset.e) {
        asset.p = new URL((asset.u ?? '') + asset.p, base).href
        asset.u = ''
      }
    }
  }

  return composition
}
