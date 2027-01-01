---
hype: 25
---

### Customize motion replay buttons

Pass `renderReplay` to [EasingEditor and SpringEditor](https://github.com/onyxia-js/onyxia/blob/main/src/controls/README.md#easing-editor) to use your own button. DevTools uses a circular play button beside the motion controls.

```tsx
import { EasingEditor, SpringEditor } from 'onyxia/controls'

function renderReplay(label: string, replay: () => void) {
  return <button type="button" aria-label={label} onClick={replay}>Preview</button>
}

function MotionSettings() {
  return (
    <>
      <EasingEditor label="Fade" renderReplay={renderReplay} />
      <SpringEditor label="Bounce" renderReplay={renderReplay} />
    </>
  )
}
```
