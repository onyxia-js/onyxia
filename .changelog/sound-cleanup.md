---
hype: 15
---

### Release pending sounds once

Replacing a loading clip or disposing a [sound bank](../src/sounds/README.md) now releases its player once.

```ts
import { createSoundBank } from 'onyxia/sounds'

const bank = createSoundBank()
const pending = bank.load('tap', '/tap.wav')
bank.dispose()
await pending.catch(() => {})
```
