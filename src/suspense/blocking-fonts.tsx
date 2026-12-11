import * as OneApp from 'one'
import { Fonts } from 'one/ui'
import type { ReactNode } from 'react'
import {
  createAssetCache,
  useAssetLoads,
  waitForAssets,
} from 'onyxia/suspense/asset-loads.js'

/** Runtime fonts and the content that should reveal with them. */
export interface BlockingFontsProps {
  /** Map of PostScript names to font URLs. Use the names in fontFamily. */
  fonts: Readonly<Record<string, string>>
  /** Content displayed when the requested fonts are available. */
  children: ReactNode
}

const fontLoads = createAssetCache((name: string, src: string) =>
  Fonts.load({ [name]: src }),
)

function canLoadFonts() {
  if (typeof Fonts?.load !== 'function') {
    return false
  }

  return OneApp.platform !== 'web' || typeof window !== 'undefined'
}

function fontKey(name: string, src: string) {
  return JSON.stringify([name, src])
}

function getFontLoads(fonts: BlockingFontsProps['fonts']) {
  return Object.entries(fonts)
    .filter(([name]) => !Fonts.isLoaded(name))
    .map(([name, src]) => fontLoads.load(fontKey(name, src), name, src))
}

/**
 * Start loading runtime fonts into the cache shared by BlockingFonts.
 * The promise rejects on failure and resolves immediately on the server.
 */
export function preloadFonts(
  fonts: BlockingFontsProps['fonts'],
): Promise<void> {
  return canLoadFonts() ? waitForAssets(getFontLoads(fonts)) : Promise.resolve()
}

/**
 * Clear cached failures for the supplied fonts. Call this before
 * resetting the Error Boundary that caught the failure.
 */
export function resetFontErrors(fonts: BlockingFontsProps['fonts']): void {
  for (const [name, src] of Object.entries(fonts)) {
    fontLoads.resetError(fontKey(name, src))
  }
}

/**
 * Wait for specific runtime fonts before revealing a Suspense boundary.
 * One registers each font under its supplied name. Children render
 * directly on the server.
 *
 * @featured
 */
export function BlockingFonts({ fonts, children }: BlockingFontsProps) {
  useAssetLoads(canLoadFonts, () => getFontLoads(fonts))
  return <>{children}</>
}
