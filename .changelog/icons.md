---
hype: 60
---

### Import individual icons in One apps

Bundle individual icons from installed Iconify collections or your own SVGs. Missing icons produce build errors that identify the import.

```ts
import { iconsPlugin } from "onyxia/icons";

export default {
  bun: { plugins: [iconsPlugin({ localDir: "assets/icons" })] },
};
```

See the [icons usage guide](https://github.com/onyxia-js/onyxia/blob/main/src/icons/README.md).
