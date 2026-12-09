---
hype: 60
---

### Import individual icons in One apps

Register `iconsPlugin()` in `one.config.ts` to bundle individual icons from an installed Iconify collection. Set `localDir` to include your own SVGs. Missing icons fail the build with the import name.

```ts
import { iconsPlugin } from "onyxia/icons";

export default {
  bun: { plugins: [iconsPlugin({ localDir: "assets/icons" })] },
};
```

```tsx
import CheckIcon from "icons:heroicons/check";
import LogoIcon from "icons:app/logo";

<LogoIcon aria-label="Acme" />;
<CheckIcon aria-label="Confirmed" />;
```
