import { renderToString } from 'octane/server'
import { jsonExpression } from '@one/route-manifest/loaders'
import { createSession } from '../session'
import { compose } from './tree'

const attr = (path: string) => path.replaceAll('&', '&amp;').replaceAll('"', '&quot;')

export function createServerApp(options) {
  return {
    async render({
      mode,
      loaderProps,
      loaderData,
      matches,
      css = [],
      preloads = [],
      bootstrapPreloads,
    }) {
      await options.getSetupPromise?.()

      const initial = { mode, matches, loaderData }
      const session = await createSession({
        ...options,
        href: loaderProps.path + (loaderProps.search ?? ''),
        initial,
      })

      let result

      try {
        const snapshot = session.getSnapshot()

        if (snapshot.error) {
          throw snapshot.error.cause
        }

        result = renderToString(compose(snapshot, session), undefined, {
          headChannel: 'separate',
        })
      } finally {
        session.dispose()
      }

      const styles = css.map((href) => `<link rel="stylesheet" href="${attr(href)}">`).join('')
      const preload = new Set([
        ...preloads,
        ...(bootstrapPreloads?.common ?? []),
        ...(bootstrapPreloads?.document ?? []),
      ])

      const links = [...preload]
        .map((href) => `<link rel="modulepreload" href="${attr(href)}">`)
        .join('')

      const data = jsonExpression({ ...initial, css }, true)

      return `<!doctype html>
<html lang="en">
<head><meta charset="utf-8">${result.head ?? ''}${styles}${links}${result.css}</head>
<body><main id="app">${result.html}</main>
<script>globalThis.__one_server_context__=${data}</script>
<script type="module" src="${attr(preloads[0])}"></script></body></html>`
    },
  }
}
