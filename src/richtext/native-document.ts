import type { SurfaceOptions } from './bridge.ts'
import { css, script } from './page-assets.js'

export function documentHTML(html: string, options: SurfaceOptions) {
  const initial = JSON.stringify({ html, options }).replaceAll('<', '\\u003c')

  return `<!doctype html><html><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; form-action 'none'; base-uri 'none'">
<style>${css}</style><style id="custom-style"></style>
</head><body><div id="editor"></div><script type="application/json" id="initial">${initial}</script>
<script>${script}</script></body></html>`
}
