# Changelog

## 1.0.0-beta.3 (2026-12-09)

### Reveal images, video posters, and runtime fonts together

Use `<BlockingImages sources={[before, after]}>` to load both images in
parallel and reveal a comparison together. `BlockingBackgroundImage` gates
a decorative background, `BlockingVideoPoster` gates a web player on its
poster, and `BlockingFonts` waits for runtime fonts.

Use `preloadImage(src)` or `preloadFonts(fonts)` to start loading ahead of a
reveal. Call `resetImageError(src)` or `resetFontErrors(fonts)` before resetting
an Error Boundary to retry a failed load. In the browser, image gates wait for
decoding.

## 1.0.0-beta.2 (2026-12-09)

### DevTools uses Octane’s panel layout

The sample preview and live macOS app share Octane’s compact project bar, tab strip, light and dark palette, and action rows. Live actions with arguments open in a dedicated form, and live tweaks are grouped and searchable.

### Launch the sandbox as a native app

Use `bun run devtools:sandbox --target ios-simulator` to launch the sandbox on the configured iPhone simulator. On a host with One's Android build support, use `bun run devtools:sandbox --target android` to build and install the native app on a USB-connected Android device.

### Pin a DevTools window above other windows

Pass `onKeepOnTopChange` to the DevTools preview to show a Keep on Top button. For example, a One desktop app can use `<Devtools onKeepOnTopChange={(pinned) => setLevel(pinned ? "floating" : "normal")} />` with `setLevel` from `useWindow()`.

### Run actions and edit tweaks from macOS DevTools

Run `bun run devtools:sandbox` to open a paired browser session. The macOS DevTools window shows the running app's actions and mounted tweaks. Apps can opt in to the same connection with `connectDevtoolsBridge({ endpoint, grant, label, tweaks, openSocket })` from `onyxia/devtools/bridge`.

### See each module’s API maturity at a glance

Module guides now display a status banner, such as Preview for `onyxia/robot`, so you can see what to expect before adopting an API.

## 1.0.0-beta.1 (2026-12-09)

### Use actions and effects throughout your app

Define and invoke named operations with `defineAction` and `runAction` from `onyxia/actions`. Use `defineEffect` to declare a broadcast and `useEffectHandler` to subscribe for a component’s lifetime.

### Use Onyxia modules in a One app

Import the modules you use from their individual `onyxia/<module>` subpaths.

- Render a DevTools panel with `onyxia/devtools` and expose live-editable values with `onyxia/tweaks`.
- Give cards and panels smooth corners on web and native with `onyxia/smooth-corners`.
- Reveal an image and its surrounding content together at a client-side Suspense boundary with `BlockingImage` from `onyxia/suspense`.
- Define and run finite state machines with `onyxia/robot` and connect them to React with `onyxia/robot/react`.
- Compose state containers and subscribe to the fields a React component reads with `onyxia/valtio`.

### Render Vercel UI SDK primitives in One

Use `createParts` from `onyxia/ui-sdk` to turn a UI SDK primitive's slots into One elements that share state.

```tsx
import { toggle } from '@ui-sdk/core/toggle'
import { createParts } from 'onyxia/ui-sdk'

const { Root: MuteButton } = createParts(toggle, { root: "button" });

function MuteButtonExample() {
  return <MuteButton aria-label="Mute audio" />
}
```
