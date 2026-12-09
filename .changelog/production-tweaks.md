---
hype: 30
---

### Ship tweak defaults in Bun production builds

Add the [Bun production tweaks plugin](../src/devtools/workspace/bun/README.md) to your production build to make `useTweak` return the supplied value without running React hooks or registering live controls.

```ts
import { productionTweaks } from 'onyxia/devtools/workspace/bun'

await Bun.build({
  entrypoints: ['./src/app.tsx'],
  outdir: './dist',
  plugins: [productionTweaks()],
})
```
