// swift-tools-version: 6.2
import PackageDescription

let package = Package(
  name: "OnyxiaVideoFrame",
  platforms: [.iOS(.v18), .macOS(.v15)],
  targets: [.target(name: "OnyxiaVideoFrame", path: ".", swiftSettings: [.swiftLanguageMode(.v6)])]
)
