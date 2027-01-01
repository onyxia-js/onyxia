---
hype: 45
---

### Keep plain fields readable across mixed themes

With `onyxia/reset` or `pandaReset`, text fields, textareas and selects use matching theme colors for text and background. That keeps light fields readable inside dark cards. To [match the card](https://github.com/onyxia-js/onyxia/blob/main/src/reset/README.md#keep-a-custom-field-surface), inherit its text color and make the field background transparent.

```css
.cardField {
  color: inherit;
  background-color: transparent;
}
```
