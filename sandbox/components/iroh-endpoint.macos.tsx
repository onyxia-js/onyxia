import {
  IrohTransport,
  IrohTransportPage,
} from '../native/OnyxiaIroh/IrohTransport.swift'
import { appleIrohView } from './iroh-apple-view'
import { useIrohWebView } from './use-iroh-webview'

const View = appleIrohView(IrohTransportPage, (id, script) =>
  IrohTransport.evaluate(id, script),
)

export function useIrohEndpoint() {
  return useIrohWebView(View)
}
