// swift-tools-version: 6.2
import PackageDescription

let package = Package(
  name: "OnyxiaRichText",
  platforms: [.macOS(.v15)],
  targets: [.target(name: "OnyxiaRichText", path: ".", swiftSettings: [.swiftLanguageMode(.v5)])]
)
