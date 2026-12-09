# Changelog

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
const { Root: MuteButton } = createParts(toggle, { root: "button" });
<MuteButton aria-label="Mute audio" />;
```
