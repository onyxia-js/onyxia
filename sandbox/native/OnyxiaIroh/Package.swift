// swift-tools-version: 6.2
import PackageDescription

let package = Package(
  name: "OnyxiaIroh",
  platforms: [.iOS(.v18), .macOS(.v15)],
  targets: [
    .executableTarget(name: "OnyxiaIroh", path: ".", swiftSettings: [.swiftLanguageMode(.v6)]),
  ]
)
