#if os(macOS)
import SwiftUI
import WebKit

public struct OnyxiaRichTextSurface: View {
  let html: String
  let command: String
  let onMessage: (String) -> Void
  let onFailure: (String) -> Void

  public var body: some View {
    Surface(input: self)
  }
}

private struct Surface: NSViewRepresentable {
  let input: OnyxiaRichTextSurface

  func makeCoordinator() -> Bridge { Bridge() }

  func makeNSView(context: Context) -> WKWebView {
    let bridge = context.coordinator
    bridge.input = input
    let configuration = WKWebViewConfiguration()
    configuration.websiteDataStore = .nonPersistent()
    configuration.userContentController.add(bridge, name: "onyxia")
    configuration.userContentController.addUserScript(WKUserScript(
      source: "window.ReactNativeWebView = {postMessage: (value) => window.webkit.messageHandlers.onyxia.postMessage(value)}",
      injectionTime: .atDocumentStart,
      forMainFrameOnly: true
    ))

    let view = WKWebView(frame: .zero, configuration: configuration)
    view.navigationDelegate = bridge
    view.loadHTMLString(input.html, baseURL: nil)
    return view
  }

  func updateNSView(_ view: WKWebView, context: Context) {
    let bridge = context.coordinator
    bridge.input = input
    guard !input.command.isEmpty, bridge.command != input.command else { return }
    bridge.command = input.command
    view.evaluateJavaScript(input.command) { [weak bridge] _, error in
      if let error { bridge?.input?.onFailure(error.localizedDescription) }
    }
  }

  static func dismantleNSView(_ view: WKWebView, coordinator: Bridge) {
    coordinator.input = nil
    view.navigationDelegate = nil
    view.configuration.userContentController.removeScriptMessageHandler(forName: "onyxia")
    view.stopLoading()
  }

  @MainActor final class Bridge: NSObject, WKScriptMessageHandler, WKNavigationDelegate {
    var input: OnyxiaRichTextSurface?
    var command = ""

    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
      guard message.frameInfo.isMainFrame, let value = message.body as? String else { return }
      input?.onMessage(value)
    }

    func webView(_ view: WKWebView, decidePolicyFor action: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
      decisionHandler(action.navigationType == .other && action.request.url?.absoluteString == "about:blank" ? .allow : .cancel)
    }

    func webView(_ view: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
      input?.onFailure(error.localizedDescription)
    }

    func webView(_ view: WKWebView, didFail navigation: WKNavigation!, withError error: Error) {
      input?.onFailure(error.localizedDescription)
    }

    func webViewWebContentProcessDidTerminate(_ view: WKWebView) {
      input?.onFailure("The rich-text WebView terminated.")
    }
  }
}
#endif
