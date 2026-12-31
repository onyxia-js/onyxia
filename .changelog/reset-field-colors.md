---
hype: 45
---

### Keep plain fields readable across mixed themes

With `onyxia/reset` or `pandaReset`, text fields, textareas and selects now use the theme foreground with the theme background. They previously inherited the parent text color, which could disappear against an opposite-theme field. If you relied on inheritance, [set both colors on the field](https://github.com/onyxia-js/onyxia/blob/main/src/reset/README.md#keep-a-custom-field-surface) to share the parent surface.

```css
.cardField {
  color: inherit;
  background-color: transparent;
}
```
