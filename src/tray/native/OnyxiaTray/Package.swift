// swift-tools-version: 6.2
import PackageDescription

let package = Package(
  name: "OnyxiaTray",
  platforms: [.macOS(.v13)],
  targets: [.target(name: "OnyxiaTray", path: ".", swiftSettings: [.swiftLanguageMode(.v6)])]
)
