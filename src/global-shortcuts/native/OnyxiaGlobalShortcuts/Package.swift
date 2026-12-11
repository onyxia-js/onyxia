// swift-tools-version: 6.2
import PackageDescription

let package = Package(
  name: "OnyxiaGlobalShortcuts",
  platforms: [.macOS(.v13)],
  targets: [.target(name: "OnyxiaGlobalShortcuts", path: ".", swiftSettings: [.swiftLanguageMode(.v5)])]
)
