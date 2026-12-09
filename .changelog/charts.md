---
hype: 95
---

### Experimental charts

Use `Chart` with named series to group or stack bars. Add a legend, format the axis, and use `onPress` to receive the selected datum.

```tsx
import { Chart, type SeriesHit } from "onyxia/charts";

<Chart
  type="bar"
  series={[
    { name: "New", values: [{ x: "Jan", y: 12 }] },
    { name: "Renewals", values: [{ x: "Jan", y: 5 }] },
  ]}
  stacked
  legend
  width={280}
  height={180}
  accessibilityLabel="Monthly revenue"
  yAxis={{ format: (value) => `$${value}` }}
  onPress={({ series, x, y }: SeriesHit) => console.log(series, x, y)}
/>;
```

Use a line or area chart with `y: null` to show gaps. Omit `width` to follow the container. Tooltips and crosshairs preview values as users scrub, while `selected` keeps a committed selection highlighted. Users can also activate named values from the **Chart data** disclosure.

```tsx
import { useState } from "react";
import { Chart, type ChartSelection } from "onyxia/charts";

function VisitsChart() {
  const [selection, setSelection] = useState<ChartSelection | null>(null);
  const visits = [
    { x: "Mon", y: 12 },
    { x: "Tue", y: null },
    { x: "Wed", y: 18 },
  ];

  return (
    <Chart
      type="line"
      series={[{ name: "Visits", values: visits }]}
      height={160}
      accessibilityLabel="Daily visits"
      tooltip
      crosshair
      onScrub={(datum) => console.log(datum?.x)}
      selected={selection}
      onPress={setSelection}
    />
  );
}
```

See the [charts usage guide](https://github.com/onyxia-js/onyxia/blob/main/src/charts/README.md) for scatter, pie, and donut charts and more axis options.
