// swift-tools-version: 6.2
import PackageDescription

let package = Package(
  name: "OnyxiaLottie",
  platforms: [.iOS(.v18), .macOS(.v15)],
  targets: [.target(name: "OnyxiaLottie", path: ".", exclude: ["Vendor/UPSTREAM.md", "Vendor/THIRD-PARTY-NOTICES.txt"], swiftSettings: [.swiftLanguageMode(.v5)])]
)
