import { exportCopy } from './native-save.ios.js'

export { nativeSaveAs } from './native-save.ios.js'
export function saveStagedCopy(_name: string, uri: string, signal?: AbortSignal) {
  return exportCopy(uri, signal)
}
