---
hype: 48
---

### Theme plain HTML before adding classes

Opt into [the HTML reset](https://github.com/onyxia-js/onyxia/blob/main/src/reset/README.md) once at the app root for inherited typography, themed fields and buttons, and visible keyboard focus.

```ts
import 'onyxia/reset'
```

Panda apps can use the [same defaults with theme tokens](https://github.com/onyxia-js/onyxia/blob/main/src/pandacss/preset/README.md#theme-plain-html) in their config instead.

```ts
import { defineConfig } from '@pandacss/dev'
import { pandaPreset, pandaReset } from 'onyxia/pandacss/preset'

export default defineConfig({
  presets: ['@pandacss/preset-base', '@pandacss/preset-panda', pandaPreset],
  globalCss: pandaReset,
})
```
