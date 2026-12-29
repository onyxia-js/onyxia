---
hype: 38
---

### Keep invalid dates visible and incomplete PINs out of form data

[Date and time fields](https://github.com/onyxia-js/onyxia/blob/main/src/controls/README.md) keep invalid text visible when focus leaves the field. Form data omits the previous valid value and any incomplete PIN. On the web, either error blocks submission.

```tsx
import { DateInput, PinInput } from 'onyxia/controls'

function Booking() {
  return <form>
    <DateInput label="Arrival" name="arrival" required />
    <PinInput label="Code" length={4} name="code" required />
    <button type="submit">Confirm</button>
  </form>
}
```

#### Limitations

Hosts without browser constraint validation need app-level submission checks.
