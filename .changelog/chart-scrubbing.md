---
hype: 25
---

### Resume chart scrubbing after a data refresh

[Charts](../src/charts/README.md) clear an active scrub when the plot empties. The next press works when data returns.

```tsx
import { Chart } from 'onyxia/charts'

function Sales({ data }: { data: { x: string; y: number }[] }) {
  return <Chart type="bar" data={data} width={300} height={200} onScrub={(hit) => console.log(hit)} />
}
```
