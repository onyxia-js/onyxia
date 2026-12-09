---
hype: 38
---

### Inspect Panda CSS in DevTools

Inspect the source location, authored styles, and generated class string for Panda CSS calls from the connected DevTools Styles tab.

```ts
import { devtoolsPlugin } from "onyxia/devtools";

export default {
  bun: {
    plugins: process.env.NODE_ENV === "development" ? [devtoolsPlugin({ modules: ["onyxia/devtools/styles"] })] : [],
  },
};
```

See the [devtools/styles usage guide](https://github.com/onyxia-js/onyxia/blob/main/src/devtools/styles/README.md).
