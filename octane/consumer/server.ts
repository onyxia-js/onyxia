import { createElement, renderToString } from 'octane/server'
import { calls, component } from './app'

const tree = createElement(component(createElement), null)
const { html } = renderToString(tree)

if (calls.mounts || calls.disposals) {
  throw Error('A browser lifecycle hook ran during SSR')
}

console.log(html)
