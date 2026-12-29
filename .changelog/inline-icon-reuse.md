---
hype: 25
---

### Faster updates for repeated inline icons

[Icon imports](https://github.com/onyxia-js/onyxia/blob/main/src/icons/README.md) now reuse static artwork across renders. Each SVG still accepts its own props, and icons with IDs keep their definitions scoped to each instance. Existing imports get the optimization automatically.

```tsx
import Check from 'icons:heroicons/check-solid'

export function Checklist({ items }: { items: string[] }) {
  return (
    <ul>
      {items.map(item => (
        <li key={item}><Check aria-hidden /> {item}</li>
      ))}
    </ul>
  )
}
```
