---
hype: 15
---

### Avoid releasing a sound player twice during loading

Replacing a clip or disposing a [sound bank](https://github.com/onyxia-js/onyxia/blob/main/src/sounds/README.md) while a clip loads now releases the player exactly once.

```ts
import { createSoundBank } from 'onyxia/sounds'

const bank = createSoundBank()
const pending = bank.load('tap', '/tap.wav')
bank.dispose()
await pending.catch(() => {})
```
