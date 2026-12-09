Airbnb Lottie source vendored for the iOS and AppKit adapters.

- Repository: https://github.com/airbnb/lottie-ios
- Tag: 4.6.1
- Commit: f4db77d7feacba0c2360b84a40c38a6ce8ff399d
- License: Apache-2.0. See the `LICENSE` file at the root of the npm package for Lottie and its bundled dependencies.
- The build copies Swift sources from the locked `lottie-ios` npm dependency, which publishes the same upstream revision as Xplat. The upstream SwiftUI wrappers (LottieView, LottieButton, and LottieSwitch) and their EpoxyCore support are excluded. One generates its own SwiftUI bridge for the native animation view.
- Embedded source notices are in `src/vendor/Lottie/Private/EmbeddedLibraries/*/README.md`.

To update the engine, update the pinned npm dependency and this revision record, confirm the upstream notices and privacy manifest, and build and run a packed One consumer on both Apple targets.

The npm package carries the upstream privacy manifest at `Vendor/Lottie/PrivacyInfo.xcprivacy`. The app’s distribution build owns its privacy manifest and bundled attribution.
