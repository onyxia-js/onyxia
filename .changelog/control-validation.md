---
hype: 38
---

### Keep invalid dates visible and incomplete PINs out of form data

[Date and time fields](https://github.com/onyxia-js/onyxia/blob/main/src/controls/README.md) keep invalid text visible when focus leaves the field. Replacing a controlled date drops stale edits. Form data omits the previous valid value and any incomplete PIN, including prefilled codes. On the web, either error blocks submission. Reset restores uncontrolled dates, PINs and clearable text fields.

```tsx
import { DateInput, PinInput, TextInput } from 'onyxia/controls'

function Booking({ date }: { date: Date }) {
  return <form>
    <DateInput value={date} readOnly label="Arrival" name="arrival" required />
    <DateInput label="Departure" name="departure" />
    <TextInput label="Notes" clearable />
    <button type="reset">Reset</button>
    <PinInput defaultValue="1" label="Code" length={4} name="code" required />
    <button type="submit">Confirm</button>
  </form>
}
```

#### Limitations

Hosts without browser constraint validation need app-level submission checks.
