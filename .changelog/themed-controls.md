### Theme controls across One targets

Searchable tag pickers keep focus in the filter while you navigate and toggle options with the keyboard. Multiple selection supports optional filtered bulk selection and clearing.

Use the experimental `onyxia/controls` module for themed inputs, switches, sliders, selection, tabs, feedback, and presentation content. Controls ship with styled defaults and take shared CSS theme tokens. Text editors retain native editing, and One still presents system pickers, alerts, and menus where the host owns those surfaces.

```tsx
import { Switch, TextInput } from "onyxia/controls";

<Switch label="Send reminders" defaultChecked />
<TextInput label="Display name" placeholder="Ada" />
```
