# Panda CSS comparison gallery

Web, macOS, iOS and Android run the same UI in `routes/index.tsx`, including every example, the heading and the theme provider. The capture script uses each host’s screenshot tool. This separate One app uses the default Onyxia preset. The parent sandbox has app-specific overrides. Use its pinned One CLI, installed sandbox dependencies, Node with TypeScript stripping, and Playwright Chromium.

## Build the fixtures

From the repository root on macOS, build Onyxia and generate One's types before Panda reads the app tsconfig. Use the same build for all four hosts.

```sh
bun run build
cd sandbox/gallery
test -e node_modules || ln -s ../node_modules node_modules
one check --no-types
bunx panda build
one check
one build
one build --target macos
one build --target ios-simulator
one build --target android
one serve --port 46782
```

For a single example, visit `http://127.0.0.1:46782/?example=SelectOpen&theme=dark`. Names come from `catalog.ts`. The same theme drives One’s `SchemeProvider`, the Panda class and the CSS color scheme. The root route waits for the local capture server. The gallery plugin seeds initial state for menus, tooltips and open Select because these controls have no public initial-open prop. It does not exercise opening gestures.

## Capture the comparison

With the specified simulator and Pixel 6 emulator booted and available, run these commands from `sandbox/` in another terminal. Keep the simulator on the gallery, leave the Mac window at its initial size and grant screen recording access to the capturing process. The capture reads the entire screen on both mobile devices.

```sh
device=776C9DF1-2853-4636-93E4-EF125CF9B24C
native=gallery/.one/native
open "$native/macos/PandaGallery.app"
xcrun simctl install "$device" "$native/ios-simulator/PandaGallery.app"
xcrun simctl launch --terminate-running-process "$device" dev.one.app.pandagallery
export ANDROID_SERIAL=emulator-5554
adb emu avd name # Check for elegant-fir-probe before installing
adb install -r "$native/android/app.apk"
adb reverse tcp:46781 tcp:46781
adb shell am start -S -W -n dev.one.app.pandagallery/dev.peach.core.PeachActivity
(cd gallery && one test --target web --url http://127.0.0.1:46782)
node --test scripts/panda-gallery.test.mjs
node scripts/panda-capture.mjs web macos ios android
node scripts/panda-report.mjs
adb reverse --remove tcp:46781
```

Set `PANDA_REPORT_DIR` for both scripts to keep a second comparison alongside a baseline. By default the capture replaces each selected host's PNGs under `~/dev/reports/onyxia/panda/`. The report combines all four hosts into a self-contained `index.html`. Close the gallery apps and stop the server after capture. Shut down any devices you booted for this run.

## Compare repeat captures

Run from `sandbox/` with two complete captures at the same window sizes and display scales. Append host names to check a subset.

```sh
node scripts/panda-compare.mjs ~/dev/reports/onyxia/panda ~/dev/reports/onyxia/panda-repeat
```

The comparison checks each example against the same host and theme. It omits system bars and reports pixels where a color channel changed by more than 8 out of 255. Missing files, changed dimensions and static changes fail the check. Review Spinner and Monitor manually because their frames vary over time. Use the side-by-side report to compare hosts with different screen sizes and font rendering.
