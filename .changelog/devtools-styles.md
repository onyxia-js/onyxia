---
hype: 38
---

### Inspect `css()` calls in DevTools

Add the DevTools Bun plugin to a development build to see the source location, authored styles, and generated class string for Bamboo CSS and Panda CSS calls in the connected Styles tab.

```ts
import { devtoolsStylesPlugin } from "onyxia/devtools/styles";

export default {
  bun: {
    plugins: process.env.NODE_ENV === "development" ? [devtoolsStylesPlugin()] : [],
  },
};
```

Render a call such as `css({ padding: "4" })` from your app's `styled-system/css`, then filter for `padding` in the Styles tab.
