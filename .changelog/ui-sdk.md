### Render Vercel UI SDK primitives in One

Use `createParts` from `onyxia/ui-sdk` to turn a UI SDK primitive's slots into One elements that share state.

```tsx
const { Root: MuteButton } = createParts(toggle, { root: "button" });
<MuteButton aria-label="Mute audio" />;
```
