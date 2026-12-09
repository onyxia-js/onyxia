import SwiftUI
import WebKit

@MainActor final class IrohTransport: PeachModule {
  init() {}

  func evaluate(id: String, script: String) async throws {
    guard let page = IrohPages.shared.get(id) else {
      throw NSError(domain: "IrohTransport", code: 1, userInfo: [NSLocalizedDescriptionKey: "The Iroh transport page closed."])
    }
    try await withCheckedThrowingContinuation { (continuation: CheckedContinuation<Void, Error>) in
      page.evaluateJavaScript(script) { _, error in
        if let error { continuation.resume(throwing: error) }
        else { continuation.resume() }
      }
    }
  }
}

public struct IrohTransportPage: View {
  let session: String
  let script: String
  let onMessage: (String) -> Void

  public var body: some View {
    IrohWebPage(session: session, script: script, onMessage: onMessage)
      .accessibilityHidden(true)
  }
}

@MainActor private final class IrohPages {
  static let shared = IrohPages()
  private var pages: [String: WeakPage] = [:]

  private final class WeakPage {
    weak var value: WKWebView?
    init(_ value: WKWebView) { self.value = value }
  }

  func add(_ id: String, _ page: WKWebView) { pages[id] = WeakPage(page) }
  func get(_ id: String) -> WKWebView? { pages[id]?.value }
  func remove(_ id: String) { pages.removeValue(forKey: id) }
}

@MainActor private final class IrohWebSession: NSObject, WKScriptMessageHandler, WKNavigationDelegate {
  let session: String
  var onMessage: (String) -> Void

  init(session: String, onMessage: @escaping (String) -> Void) {
    self.session = session
    self.onMessage = onMessage
  }

  func makePage(script: String) -> WKWebView {
    let content = WKUserContentController()
    content.add(self, name: "iroh")
    let bootstrap = """
      globalThis.ReactNativeWebView = { postMessage(message) {
        window.webkit.messageHandlers.iroh.postMessage(message);
      }};
      """
    content.addUserScript(WKUserScript(
      source: bootstrap + "\n" + script,
      injectionTime: .atDocumentStart,
      forMainFrameOnly: true
    ))
    let configuration = WKWebViewConfiguration()
    configuration.userContentController = content
    configuration.websiteDataStore = .nonPersistent()
    configuration.mediaTypesRequiringUserActionForPlayback = []
    #if os(iOS)
    configuration.allowsInlineMediaPlayback = true
    #endif
    let page = WKWebView(frame: .zero, configuration: configuration)
    page.navigationDelegate = self
    IrohPages.shared.add(session, page)
    page.loadHTMLString("<!doctype html><body style='background:transparent'></body>", baseURL: URL(string: "http://localhost/"))
    return page
  }

  func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
    if let value = message.body as? String { onMessage(value) }
  }

  func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
    onMessage("{\"transportError\":\"The Iroh transport view closed.\"}")
  }

  func dispose(_ page: WKWebView) {
    IrohPages.shared.remove(session)
    page.stopLoading()
    page.configuration.userContentController.removeScriptMessageHandler(forName: "iroh")
  }
}

#if os(macOS)
private struct IrohWebPage: NSViewRepresentable {
  let session: String
  let script: String
  let onMessage: (String) -> Void

  func makeCoordinator() -> IrohWebSession { IrohWebSession(session: session, onMessage: onMessage) }
  func makeNSView(context: Context) -> WKWebView { context.coordinator.makePage(script: script) }
  func updateNSView(_ page: WKWebView, context: Context) { context.coordinator.onMessage = onMessage }
  static func dismantleNSView(_ page: WKWebView, coordinator: IrohWebSession) { coordinator.dispose(page) }
}
#else
private struct IrohWebPage: UIViewRepresentable {
  let session: String
  let script: String
  let onMessage: (String) -> Void

  func makeCoordinator() -> IrohWebSession { IrohWebSession(session: session, onMessage: onMessage) }
  func makeUIView(context: Context) -> WKWebView { context.coordinator.makePage(script: script) }
  func updateUIView(_ page: WKWebView, context: Context) { context.coordinator.onMessage = onMessage }
  static func dismantleUIView(_ page: WKWebView, coordinator: IrohWebSession) { coordinator.dispose(page) }
}
#endif
