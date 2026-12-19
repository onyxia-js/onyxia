import { createElement } from 'octane'
import { RouteContext } from '@onyxia-js/octane/router'

export function compose(snapshot, session) {
  const { chain, params, error } = snapshot
  const fallback =
    error?.kind === 'loader'
      ? createElement('p', { role: 'alert' }, 'Could not load this page.')
      : null

  return chain.reduceRight(
    (child, { key, module, data }) =>
      createElement(
        RouteContext,
        { key, value: { session, snapshot, data, child } },
        createElement(module.default, { params, loaderData: data }, child),
      ),
    fallback,
  )
}
