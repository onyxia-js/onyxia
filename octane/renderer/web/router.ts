import { createElement } from 'octane'

export * from '../router'
export function Link({ href, children, ...props }) {
  return createElement('a', { ...props, href }, children)
}
