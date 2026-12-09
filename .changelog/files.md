---
hype: 65
---

### Pick and save file attachments

Pick a temporary attachment with One, read it with a size limit and an abort signal, and release it when the read finishes.

```ts
import { pick, readBytes, release } from "onyxia/files";

async function attachPdf(signal: AbortSignal) {
  const result = await pick({ type: "application/pdf" });
  if (result.status !== "picked") return;

  try {
    return await readBytes(result.attachments[0], {
      maxBytes: 5 * 1024 * 1024,
      signal,
    });
  } finally {
    await Promise.all(result.attachments.map(release));
  }
}
```

Call `saveAs` from a user gesture. Supported browsers report `"saved"` when the write completes.

```tsx
import { saveAs } from "onyxia/files";

<button
  type="button"
  onClick={async () => {
    const result = await saveAs("report.pdf", reportBytes);
    if (result === "saved") console.log("Report saved");
  }}
>
  Save report
</button>;
```
