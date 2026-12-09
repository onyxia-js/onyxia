import AppKit
import SwiftUI

public struct NativeFileDrop: View {
  let enabled: Bool
  let onFiles: (String) -> Void

  public var body: some View {
    DropReceiver(enabled: enabled, onFiles: onFiles)
      .accessibilityLabel("Drop local files")
  }
}

private struct DropReceiver: NSViewRepresentable {
  let enabled: Bool
  let onFiles: (String) -> Void

  func makeNSView(context: Context) -> FileDropView {
    let view = FileDropView()
    view.registerForDraggedTypes([.fileURL])
    view.acceptsDrops = enabled
    view.onFiles = onFiles
    return view
  }

  func updateNSView(_ view: FileDropView, context: Context) {
    view.acceptsDrops = enabled
    view.onFiles = onFiles
  }
}

private final class FileDropView: NSView {
  var acceptsDrops = true
  var onFiles: ((String) -> Void)?

  override func draggingEntered(_ sender: any NSDraggingInfo) -> NSDragOperation {
    acceptsDrops && sender.draggingSourceOperationMask.contains(.copy) &&
      sender.draggingPasteboard.canReadObject(forClasses: [NSURL.self], options: [.urlReadingFileURLsOnly: true])
      ? .copy : []
  }

  override func performDragOperation(_ sender: any NSDraggingInfo) -> Bool {
    guard acceptsDrops, sender.draggingSourceOperationMask.contains(.copy),
      let onFiles,
      let json = fileDropPayload(sender.draggingPasteboard)
    else { return false }

    onFiles(json)
    return true
  }
}

@MainActor
func fileDropPayload(_ pasteboard: NSPasteboard) -> String? {
  guard let urls = pasteboard.readObjects(
    forClasses: [NSURL.self], options: nil
  ) as? [URL], !urls.isEmpty,
    urls.allSatisfy({ $0.isFileURL && ($0.host ?? "").isEmpty }),
    let json = try? JSONEncoder().encode(urls.map(\.absoluteString))
  else { return nil }
  return String(decoding: json, as: UTF8.self)
}
