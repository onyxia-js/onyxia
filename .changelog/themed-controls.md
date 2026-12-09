---
hype: 85
---

### Theme controls across One targets

Use experimental controls with styled defaults and shared CSS theme tokens. Customize their appearance while retaining native text editing.

```tsx
import { Switch, TextInput } from "onyxia/controls";

export function Preferences() {
  return (
    <section style={{ "--onyxia-control-accent": "#225bd2" }}>
      <Switch label="Send reminders" defaultChecked />
      <TextInput label="Display name" placeholder="Ada" />
    </section>
  );
}
```

See the [controls usage guide](https://github.com/onyxia-js/onyxia/blob/main/src/controls/README.md).
