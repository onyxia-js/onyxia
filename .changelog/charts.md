### Experimental bar charts

Render a bar chart with `Chart` from `onyxia/charts` and use `onPress` to receive the selected datum from a named bar.

```tsx
import { Chart } from "onyxia/charts";

<Chart
  type="bar"
  data={[
    { x: "Jan", y: 12 },
    { x: "Feb", y: -5 },
  ]}
  width={280}
  height={180}
  accessibilityLabel="Monthly balance"
  onPress={({ x, y }) => console.log(x, y)}
/>;
```
