import AppKit
import ApplicationServices
import Foundation

guard AXIsProcessTrusted(), CommandLine.arguments.count == 3 else { fatalError("Accessibility permission and a bundle ID are required") }
let apps = NSRunningApplication.runningApplications(withBundleIdentifier: CommandLine.arguments[1])
guard apps.count == 1, let app = apps.first else { fatalError("expected exactly one test app") }
let root = AXUIElementCreateApplication(app.processIdentifier)
var windowsValue: CFTypeRef?
guard AXUIElementCopyAttributeValue(root, kAXWindowsAttribute as CFString, &windowsValue) == .success,
      let window = (windowsValue as? [AXUIElement])?.first else { fatalError("window missing") }
var posValue: CFTypeRef?, sizeValue: CFTypeRef?
guard AXUIElementCopyAttributeValue(window, kAXPositionAttribute as CFString, &posValue) == .success,
      AXUIElementCopyAttributeValue(window, kAXSizeAttribute as CFString, &sizeValue) == .success else { fatalError("bounds missing") }
var position = CGPoint.zero, size = CGSize.zero
AXValueGetValue(posValue as! AXValue, .cgPoint, &position)
AXValueGetValue(sizeValue as! AXValue, .cgSize, &size)
let mode = CommandLine.arguments[2]
guard mode == "page" || mode == "dismiss" else { fatalError("unknown drag mode") }
let start = CGPoint(x: position.x + size.width * (mode == "page" ? 0.72 : 0.5), y: position.y + size.height * (mode == "page" ? 0.48 : 0.35))
let end = CGPoint(x: position.x + size.width * (mode == "page" ? 0.28 : 0.5), y: position.y + size.height * (mode == "page" ? 0.48 : 0.78))
let source = CGEventSource(stateID: .hidSystemState)
func send(_ type: CGEventType, _ point: CGPoint) {
  guard let event = CGEvent(mouseEventSource: source, mouseType: type, mouseCursorPosition: point, mouseButton: .left) else { fatalError("event missing") }
  event.setIntegerValueField(.mouseEventClickState, value: 1)
  event.post(tap: .cgSessionEventTap)
}
app.activate()
AXUIElementPerformAction(window, kAXRaiseAction as CFString)
Thread.sleep(forTimeInterval: 0.2)
let visible = CGWindowListCopyWindowInfo([.optionOnScreenOnly, .excludeDesktopElements], kCGNullWindowID) as? [[String: Any]] ?? []
for index in 0...20 {
  let t = CGFloat(index) / 20
  let point = CGPoint(x: start.x + (end.x - start.x) * t, y: start.y + (end.y - start.y) * t)
  let top = visible.first { entry in
    guard (entry[kCGWindowLayer as String] as? Int) == 0,
          let bounds = entry[kCGWindowBounds as String] as? [String: Any],
          let rect = CGRect(dictionaryRepresentation: bounds as CFDictionary) else { return false }
    return rect.contains(point)
  }
  guard top?[kCGWindowOwnerPID as String] as? Int32 == app.processIdentifier else {
    fatalError("the drag path is covered by another application")
  }
}
send(.leftMouseDown, start)
for index in 1...20 {
  let t = CGFloat(index) / 20
  send(.leftMouseDragged, CGPoint(x: start.x + (end.x - start.x) * t, y: start.y + (end.y - start.y) * t))
  Thread.sleep(forTimeInterval: 0.015)
}
send(.leftMouseUp, end)
