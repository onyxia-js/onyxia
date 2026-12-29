---
hype: 25
---

### Resume chart scrubbing after a data refresh

[Charts](https://github.com/onyxia-js/onyxia/blob/main/src/charts/README.md) now end the current scrub when a refresh empties the plot. You can scrub again as soon as the data returns.

```tsx
import { Chart } from 'onyxia/charts'

function Sales({ data }: { data: { x: string; y: number }[] }) {
  return <Chart type="bar" data={data} width={300} height={200} onScrub={(hit) => console.log(hit)} />
}
```
