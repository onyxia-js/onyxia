---
hype: 65
---

### Pick, store, and save file attachments

Accept attachments through file pickers, drag and drop, browser paste, or native integrations. Read bounded byte ranges, stream contents, and keep app-private copies that can be reopened later. Save files to user-chosen destinations on supported hosts or hand them to the browser download manager. File operations support cancellation and size limits.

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

See the [files usage guide](https://github.com/onyxia-js/onyxia/blob/main/src/files/README.md).
