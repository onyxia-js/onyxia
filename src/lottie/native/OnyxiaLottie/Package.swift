// swift-tools-version: 6.2
import PackageDescription

let package = Package(
  name: "OnyxiaLottie",
  platforms: [.iOS(.v18), .macOS(.v15)],
  dependencies: [.package(url: "https://github.com/airbnb/lottie-ios.git", exact: "4.6.1")],
  targets: [.target(name: "OnyxiaLottie", dependencies: [.product(name: "Lottie", package: "lottie-ios")], path: ".", swiftSettings: [.swiftLanguageMode(.v5)])]
)
