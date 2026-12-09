// swift-tools-version: 6.2
import PackageDescription

let package = Package(
  name: "OnyxiaPulsar",
  platforms: [.iOS(.v18), .macOS(.v15)],
  targets: [.target(name: "OnyxiaPulsar", path: ".", exclude: ["Vendor/LICENSE"], swiftSettings: [.swiftLanguageMode(.v6)])]
)
