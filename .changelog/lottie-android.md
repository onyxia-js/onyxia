---
hype: 10
---

### Lottie Android renderer temporarily removed

The experimental `onyxia/lottie` module no longer includes an Android renderer or requires the Android Lottie Gradle dependency. Apps can provide their own engine on Android; see the [Lottie usage guide](../src/lottie/README.md).

#### Limitations

Android playback requires an app-owned engine. Built-in playback remains available on iOS, macOS, and web.
