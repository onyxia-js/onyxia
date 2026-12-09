### Theme controls across One targets

Use the experimental `onyxia/controls` module for themed inputs, switches, sliders, selection, tabs, feedback, and presentation content. Controls ship with styled defaults and take shared CSS theme tokens. Text editors retain native editing, and One still presents system pickers, alerts, and menus where the host owns those surfaces.

```tsx
import { Switch, TextInput } from "onyxia/controls";

<Switch label="Send reminders" defaultChecked />
<TextInput label="Display name" placeholder="Ada" />
```
