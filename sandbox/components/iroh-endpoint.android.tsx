import { Android } from 'one/android'
import { useIrohWebView } from './use-iroh-webview'

export function useIrohEndpoint() {
  return useIrohWebView(Android.WebView)
}
