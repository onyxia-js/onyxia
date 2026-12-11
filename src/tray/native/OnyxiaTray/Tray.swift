import AppKit
import Foundation

@MainActor final class OnyxiaTray: PeachModule {
  private final class Entry {
    let id: String
    let statusItem: NSStatusItem
    let target: TrayTarget
    var menu: NSMenu?
    var callbacks: [Int: TrayCallback] = [:]
    var nextTag = 1
    var openingMenu = false

    init(id: String, statusItem: NSStatusItem, target: TrayTarget) {
      self.id = id
      self.statusItem = statusItem
      self.target = target
    }
  }

  private struct TrayCallback {
    let type: String
    let token: String
    let value: String?
    let selectedValue: String?
    let checked: Bool
  }

  private var entries: [String: Entry] = [:]
  private var onEventHandler: ((String) -> Void)?
  private var residencyTokens = Set<String>()
  private var originalActivationPolicy: NSApplication.ActivationPolicy?

  init() {}

  func isSupported() -> Bool {
    true
  }

  func onEvent(_ callback: @escaping (String) -> Void) {
    onEventHandler = callback
  }

  func create(_ id: String, _ optionsJSON: String) throws -> Bool {
    guard !id.isEmpty, entries[id] == nil else {
      throw TrayNativeError("invalid-options", "Tray id is empty or already registered.")
    }
    guard let options = parse(optionsJSON) else {
      throw TrayNativeError("invalid-options", "Tray options could not be decoded.")
    }

    let statusItem = NSStatusBar.system.statusItem(withLength: NSStatusItem.variableLength)
    statusItem.autosaveName = NSStatusItem.AutosaveName(id)
    let target = TrayTarget()
    let entry = Entry(id: id, statusItem: statusItem, target: target)
    entries[id] = entry
    target.onActivate = { [weak self, weak entry] in
      guard let self, let entry else { return }
      self.handleClick(entry)
    }
    target.onSelect = { [weak self, weak entry] sender in
      guard let self, let entry else { return }
      self.handleSelection(entry, sender: sender)
    }

    do {
      try apply(options, to: entry)
      return true
    } catch {
      destroy(id)
      throw error
    }
  }

  func update(_ id: String, _ optionsJSON: String) throws -> Bool {
    guard let entry = entries[id], let options = parse(optionsJSON) else {
      throw TrayNativeError("destroyed", "Tray does not exist or update data could not be decoded.")
    }
    try apply(options, to: entry)
    return true
  }

  func destroy(_ id: String) {
    guard let entry = entries.removeValue(forKey: id) else { return }
    entry.target.onActivate = nil
    entry.target.onSelect = nil
    entry.statusItem.button?.target = nil
    entry.statusItem.button?.action = nil
    entry.statusItem.menu = nil
    NSStatusBar.system.removeStatusItem(entry.statusItem)
    entry.callbacks.removeAll()
  }

  func showWindows() -> Bool {
    let windows = appWindows()
    guard !windows.isEmpty else { return false }
    NSApp.unhide(nil)
    NSApp.activate(ignoringOtherApps: true)
    for window in windows {
      window.makeKeyAndOrderFront(nil)
    }
    return true
  }

  func hideWindows() {
    NSApp.hide(nil)
  }

  func toggleWindows() -> Bool {
    if windowsVisible() {
      hideWindows()
      return false
    }
    return showWindows()
  }

  func windowsVisible() -> Bool {
    appWindows().contains(where: \.isVisible)
  }

  func beginResidency(_ token: String) throws -> Bool {
    if residencyTokens.isEmpty {
      originalActivationPolicy = NSApp.activationPolicy()
      guard NSApp.setActivationPolicy(.accessory) else {
        originalActivationPolicy = nil
        throw TrayNativeError("unsupported-runtime", "AppKit rejected the menu-bar activation policy.")
      }
    }
    residencyTokens.insert(token)
    return true
  }

  func endResidency(_ token: String) {
    residencyTokens.remove(token)
    guard residencyTokens.isEmpty, let originalActivationPolicy else { return }
    NSApp.setActivationPolicy(originalActivationPolicy)
    self.originalActivationPolicy = nil
  }

  private func parse(_ text: String) -> [String: Any]? {
    guard let data = text.data(using: .utf8) else { return nil }
    return (try? JSONSerialization.jsonObject(with: data)) as? [String: Any]
  }

  private func apply(_ options: [String: Any], to entry: Entry) throws {
    guard let icon = options["icon"] as? [String: Any],
      let iconType = icon["type"] as? String,
      let button = entry.statusItem.button
    else {
      throw TrayNativeError("invalid-icon", "A valid macOS tray icon is required.")
    }

    let accessibilityLabel = options["title"] as? String ?? options["tooltip"] as? String ?? entry.id
    if iconType == "file" {
      guard let path = icon["path"] as? String, path.hasPrefix("/"),
        let image = NSImage(contentsOfFile: path)
      else {
        throw TrayNativeError("invalid-icon", "Tray icon file must be a readable absolute path.")
      }
      image.isTemplate = icon["isTemplate"] as? Bool ?? false
      if image.size.height > 0 {
        image.size = NSSize(width: image.size.width * 18 / image.size.height, height: 18)
      }
      button.image = image
    } else if iconType == "named" {
      guard let name = icon["name"] as? String,
        let image = NSImage(systemSymbolName: name, accessibilityDescription: accessibilityLabel)
      else {
        throw TrayNativeError("invalid-icon", "Tray SF Symbol was not found.")
      }
      image.isTemplate = true
      button.image = image
    } else {
      throw TrayNativeError("invalid-icon", "Unknown macOS tray icon type.")
    }

    button.title = options["title"] as? String ?? ""
    button.imagePosition = button.title.isEmpty ? .imageOnly : .imageLeading
    button.toolTip = options["tooltip"] as? String

    entry.callbacks.removeAll()
    entry.nextTag = 1
    let rows = options["menu"] as? [[String: Any]] ?? []
    let menu = NSMenu()
    menu.autoenablesItems = false
    build(rows, into: menu, entry: entry, first: true)
    entry.menu = menu.items.isEmpty ? nil : menu

    if options["onActivate"] as? Bool == true {
      entry.statusItem.menu = nil
      button.target = entry.target
      button.action = #selector(TrayTarget.activate(_:))
      button.sendAction(on: [.leftMouseUp, .rightMouseUp])
    } else {
      button.target = nil
      button.action = nil
      entry.statusItem.menu = entry.menu
    }
  }

  private func build(_ rows: [[String: Any]], into menu: NSMenu, entry: Entry, first: Bool) {
    for (index, row) in rows.enumerated() {
      guard let type = row["type"] as? String else { continue }
      switch type {
      case "separator":
        menu.addItem(.separator())
      case "action", "checkbox":
        menu.addItem(makeSelectable(row, type: type, entry: entry))
      case "radio-group":
        if let label = row["label"] as? String, !label.isEmpty {
          if index > 0 || !first { menu.addItem(.separator()) }
          let heading = NSMenuItem(title: label, action: nil, keyEquivalent: "")
          heading.isEnabled = false
          menu.addItem(heading)
        }
        let selected = row["value"] as? String
        let options = row["items"] as? [[String: Any]] ?? []
        for option in options {
          let item = makeSelectable(
            option,
            type: "radio",
            entry: entry,
            selectedValue: selected
          )
          item.state = option["value"] as? String == selected ? .on : .off
          item.isEnabled = item.isEnabled && (row["isDisabled"] as? Bool != true)
          menu.addItem(item)
        }
      case "submenu":
        let label = row["label"] as? String ?? ""
        let item = NSMenuItem(title: label, action: nil, keyEquivalent: "")
        item.isEnabled = row["isDisabled"] as? Bool != true
        let submenu = NSMenu(title: label)
        submenu.autoenablesItems = false
        build(row["items"] as? [[String: Any]] ?? [], into: submenu, entry: entry, first: true)
        item.submenu = submenu
        menu.addItem(item)
      case "section":
        if index > 0 || !first { menu.addItem(.separator()) }
        let heading = NSMenuItem(title: row["label"] as? String ?? "", action: nil, keyEquivalent: "")
        heading.isEnabled = false
        menu.addItem(heading)
        build(row["items"] as? [[String: Any]] ?? [], into: menu, entry: entry, first: false)
      default:
        continue
      }
    }
  }

  private func makeSelectable(
    _ row: [String: Any],
    type: String,
    entry: Entry,
    selectedValue: String? = nil
  ) -> NSMenuItem {
    let item = NSMenuItem(title: row["label"] as? String ?? "", action: #selector(TrayTarget.select(_:)), keyEquivalent: "")
    item.target = entry.target
    item.isEnabled = row["isDisabled"] as? Bool != true
    let tag = entry.nextTag
    entry.nextTag += 1
    item.tag = tag
    entry.callbacks[tag] = TrayCallback(
      type: type,
      token: row["token"] as? String ?? "",
      value: row["value"] as? String,
      selectedValue: selectedValue,
      checked: row["value"] as? Bool ?? false
    )
    if type == "checkbox" {
      item.state = row["value"] as? Bool == true ? .on : .off
    }
    return item
  }

  private func handleClick(_ entry: Entry) {
    guard entries[entry.id] === entry, !entry.openingMenu else { return }
    let event = NSApp.currentEvent
    let secondary = event?.type == .rightMouseUp ||
      (event?.type == .leftMouseUp && event?.modifierFlags.contains(.control) == true)
    if secondary {
      guard let menu = entry.menu, let button = entry.statusItem.button else { return }
      entry.openingMenu = true
      entry.statusItem.menu = menu
      button.performClick(nil)
      entry.openingMenu = false
      entry.statusItem.menu = nil
    } else {
      emit(["id": entry.id, "type": "activate"])
    }
  }

  private func handleSelection(_ entry: Entry, sender: NSMenuItem) {
    guard let callback = entry.callbacks[sender.tag] else { return }
    if callback.type == "checkbox" {
      emit(["id": entry.id, "type": "checkbox", "token": callback.token, "value": !callback.checked])
    } else if callback.type == "radio" {
      guard callback.value != callback.selectedValue else { return }
      emit(["id": entry.id, "type": "radio", "token": callback.token, "value": callback.value ?? ""])
    } else {
      emit(["id": entry.id, "type": "action", "token": callback.token])
    }
  }

  private func emit(_ event: [String: Any]) {
    guard let data = try? JSONSerialization.data(withJSONObject: event),
      let text = String(data: data, encoding: .utf8)
    else { return }
    onEventHandler?(text)
  }

  private func appWindows() -> [NSWindow] {
    NSApp.windows.filter(\.canBecomeMain)
  }
}

private final class TrayTarget: NSObject {
  var onActivate: (() -> Void)?
  var onSelect: ((NSMenuItem) -> Void)?

  @objc func activate(_ sender: Any?) { onActivate?() }
  @objc func select(_ sender: NSMenuItem) { onSelect?(sender) }
}

private struct TrayNativeError: LocalizedError {
  let message: String

  init(_ code: String, _ message: String) {
    self.message = "\(code): \(message)"
  }

  var errorDescription: String? { message }
}
