# Panda CSS comparison gallery

Web, macOS and iOS run the same UI in `routes/index.tsx`, including every example, the heading and the theme provider. The capture script uses each host’s screenshot tool. This separate One app uses the default Onyxia preset. The parent sandbox has app-specific overrides. Use its pinned One CLI, installed sandbox dependencies, Node with TypeScript stripping, and Playwright Chromium.

## Build the fixtures

From the repository root on macOS, build Onyxia and generate One's types before Panda reads the app tsconfig. Use the same build for all three hosts.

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
one serve --port 46782
```

For a single example, visit `http://127.0.0.1:46782/?example=SelectOpen&theme=dark`. Names come from `catalog.ts`. The same theme drives One’s `SchemeProvider`, the Panda class and the CSS color scheme. The root route waits for the local capture server. The gallery plugin seeds initial state for menus, tooltips and open Select because these controls have no public initial-open prop. It does not exercise opening gestures.

## Capture the comparison

With the specified simulator booted and available, run these commands from `sandbox/` in another terminal. Keep the simulator on the gallery, leave the Mac window at its initial size and grant screen recording access to the capturing process. The capture reads the entire simulator screen.

```sh
device=776C9DF1-2853-4636-93E4-EF125CF9B24C
native=gallery/.one/native
open "$native/macos/PandaGallery.app"
xcrun simctl install "$device" "$native/ios-simulator/PandaGallery.app"
xcrun simctl launch --terminate-running-process "$device" dev.one.app.pandagallery
node --test scripts/panda-gallery.test.mjs
node scripts/panda-capture.mjs web macos ios
node scripts/panda-report.mjs
```

Set `PANDA_REPORT_DIR` for both scripts to keep a second comparison alongside a baseline. By default the capture replaces each selected host's PNGs under `~/dev/reports/onyxia/panda/`. The report combines all three hosts into a self-contained `index.html`. Close the gallery apps and stop the server after capture. Shut down the simulator if you booted it for this run.
