---
hype: 50
---

### Measure and lay out reusable text

Prepare text once and reuse its measurements across widths. Use line geometry for app-owned rendering and the rich-inline subpath for mixed runs and fixed-width objects.

```ts
import { layoutWithLines, prepareWithSegments } from 'onyxia/pretext'

const text = prepareWithSegments('A reusable paragraph', '16px system-ui')
const lines = layoutWithLines(text, 180, 24)
console.log(lines.height, lines.lines)
```

See the [pretext guide](https://github.com/onyxia-js/onyxia/tree/main/src/pretext) for setup and details.

#### Limitations

Web requires Canvas and loaded fonts. iOS and macOS use native advances and estimate wrapping; results can differ from One's renderer. Android, Linux, Windows and server-side preparation are unsupported. Native font shorthand and fallback are limited as described in the guide.
