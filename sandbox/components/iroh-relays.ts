import { One } from 'one'

export function relayURLs() {
  const relay = One.AppInfo.meta.onyxiaIrohRelay
  return typeof relay === 'string' && relay ? [relay] : undefined
}
