// swift-tools-version: 6.2
import PackageDescription

let package = Package(
  name: "OnyxiaFileDrop",
  platforms: [.macOS(.v15)],
  targets: [
    .executableTarget(name: "OnyxiaFileDrop", path: ".", swiftSettings: [.swiftLanguageMode(.v6)]),
  ]
)
