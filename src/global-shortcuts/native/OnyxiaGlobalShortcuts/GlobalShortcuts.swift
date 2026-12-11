import Carbon

@MainActor final class OnyxiaGlobalShortcuts: PeachModule {
  private var references: [Int: EventHotKeyRef] = [:]
  private var handler: EventHandlerRef?
  private var activation: ((Int) -> Void)?

  init() {}

  func onHotkey(_ callback: @escaping (Int) -> Void) {
    activation = callback
  }

  func isReserved(_ keyCode: Int, modifiers: Int) -> Bool {
    var unmanagedEntries: Unmanaged<CFArray>?

    guard CopySymbolicHotKeys(&unmanagedEntries) == noErr,
          let rawEntries = unmanagedEntries?.takeRetainedValue(),
          let entries = rawEntries as? [[String: Any]]
    else {
      return false
    }

    let modifierMask = UInt32(cmdKey | shiftKey | optionKey | controlKey)
    let requestedModifiers = UInt32(modifiers) & modifierMask

    return entries.contains { entry in
      guard
        let enabled = entry[kHISymbolicHotKeyEnabled as String] as? NSNumber,
        enabled.boolValue,
        let registeredKeyCode = entry[kHISymbolicHotKeyCode as String] as? NSNumber,
        let registeredModifiers = entry[kHISymbolicHotKeyModifiers as String] as? NSNumber
      else {
        return false
      }

      return registeredKeyCode.intValue == keyCode &&
        (registeredModifiers.uint32Value & modifierMask) == requestedModifiers
    }
  }

  func register(_ key: Int, keyCode: Int, modifiers: Int) -> Int {
    guard installHandler() == noErr else { return -9877 }
    let identifier = EventHotKeyID(signature: 0x4f4e5958, id: UInt32(key))
    var reference: EventHotKeyRef?
    let status = RegisterEventHotKey(
      UInt32(keyCode), UInt32(modifiers), identifier,
      GetApplicationEventTarget(), 0, &reference
    )
    if status == noErr, let reference { references[key] = reference }
    return Int(status)
  }

  func unregister(_ key: Int) -> Int {
    guard let reference = references.removeValue(forKey: key) else { return 0 }
    let status = UnregisterEventHotKey(reference)
    if references.isEmpty, let handler {
      RemoveEventHandler(handler)
      self.handler = nil
    }
    return Int(status)
  }

  private func installHandler() -> OSStatus {
    guard handler == nil else { return noErr }
    var eventType = EventTypeSpec(eventClass: OSType(kEventClassKeyboard), eventKind: UInt32(kEventHotKeyPressed))
    var installed: EventHandlerRef?
    // Carbon owns this handler until the last hotkey is released; its context stays valid through that lifetime.
    let context = Unmanaged.passUnretained(self).toOpaque()
    let status = InstallEventHandler(
      GetApplicationEventTarget(),
      { _, event, context in
        guard let event, let context else { return noErr }
        var identifier = EventHotKeyID()
        let result = GetEventParameter(
          event, EventParamName(kEventParamDirectObject),
          EventParamType(typeEventHotKeyID), nil,
          MemoryLayout<EventHotKeyID>.size, nil, &identifier
        )
        guard result == noErr else { return result }
        let owner = Unmanaged<OnyxiaGlobalShortcuts>.fromOpaque(context).takeUnretainedValue()
        MainActor.assumeIsolated { owner.activation?(Int(identifier.id)) }
        return noErr
      },
      1, &eventType, context, &installed
    )
    if status == noErr { handler = installed }
    return status
  }
}
