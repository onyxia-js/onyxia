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

Bar charts also accept `series` with named groups, an optional legend, and separate positive and negative stacks via `stacked`. Use `xAxis` and `yAxis` to format or hide labels and configure ticks and grid lines.

Build line, area, scatter, pie, and donut charts with the same `Chart` component. Use `y: null` for gaps in line and area series. The **Chart data** disclosure exposes named values for keyboard and assistive activation.

Omit `width` to follow the container. Use `tooltip`, `crosshair`, and `onScrub` to preview values as users explore the plot.

Pass `selected` to keep the selected mark highlighted across pointer, touch, and keyboard input, with the selected datum exposed as pressed.
