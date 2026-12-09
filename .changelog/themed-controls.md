---
hype: 85
---

### Theme controls across One targets

The experimental `onyxia/controls` module ships with styled defaults and shared CSS theme tokens. For example, set the accent for a preferences section while retaining native text editing.

```tsx
import { Switch, TextInput } from "onyxia/controls";

<section style={{ "--onyxia-control-accent": "#225bd2" }}>
  <Switch label="Send reminders" defaultChecked />
  <TextInput label="Display name" placeholder="Ada" />
</section>;
```

Searchable tag pickers keep focus in the filter during keyboard navigation and selection. Enable `selectAll` to select the matching tags and `clearable` to clear the selection.

```tsx
import { Select } from "onyxia/controls";

<Select label="Tags" multiple searchable selectAll clearable options={tags} />;
```

See the [controls usage guide](https://github.com/onyxia-js/onyxia/blob/main/src/controls/README.md) for the full API.
