---
hype: 95
---

### Experimental charts

Render responsive bar, line, area, scatter, pie, and donut charts. Group or stack series, customize axes and legends, and let users explore data with tooltips, crosshairs, selection, and an accessible data disclosure.

```tsx
import { Chart } from "onyxia/charts";

export function RevenueChart() {
  return (
    <Chart
      type="bar"
      accessibilityLabel="Monthly revenue"
      data={[{ x: "Jan", y: 12 }]}
      width={280}
      height={180}
      onPress={({ y }) => console.log(y)}
    />
  );
}
```

See the [charts usage guide](https://github.com/onyxia-js/onyxia/blob/main/src/charts/README.md).
