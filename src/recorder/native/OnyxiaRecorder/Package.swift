// swift-tools-version: 6.2
import PackageDescription

let package = Package(
  name: "OnyxiaRecorder",
  platforms: [.iOS(.v18), .macOS(.v15)],
  targets: [.target(name: "OnyxiaRecorder", path: ".", swiftSettings: [.swiftLanguageMode(.v6)])]
)
