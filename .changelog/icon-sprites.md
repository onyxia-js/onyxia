---
hype: 55
---

### Share repeated SVG icons on the web

Append `?sprite` to Iconify or local imports to share one symbol per icon after hydration. Native keeps the regular SVG. See the [icons guide](../src/icons/README.md) for setup.

```tsx
import Check from 'icons:heroicons/check?sprite'
import Logo from 'icons:app/logo?sprite'

export function Status() {
  return (
    <section>
      <Logo role="img" aria-label="Acme" />
      <p><Check aria-hidden /> Saved</p>
      <p><Check aria-hidden /> Synced</p>
    </section>
  )
}
```

#### Limitations

Prerendered HTML still includes each SVG. Use static, self-contained artwork. Sprite imports reject scripts, event attributes, external references and unsupported SVG elements.
