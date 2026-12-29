---
hype: 38
---

### Keep invalid edits visible

[Date and time fields](../src/controls/README.md) keep invalid edits on blur and exclude the previous value from form data. PIN fields exclude partial codes. Web forms check both constraints before submitting.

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
