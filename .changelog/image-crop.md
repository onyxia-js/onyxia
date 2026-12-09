---
hype: 70
---

### Select an image crop

Use `ImageCrop` for a controlled selector. This example locks the selection to a square and reports the final rectangle in original-image pixels.

```tsx
import { ImageCrop } from "onyxia/image-crop";

<ImageCrop
  src="/photo.jpg"
  alt="Photo to crop"
  width={320}
  height={240}
  imageWidth={640}
  imageHeight={480}
  crop={crop}
  onChange={setCrop}
  aspect={1}
  onComplete={saveSelection}
/>;
```

Use `useImageCrop` to wire drag and keyboard behavior into custom markup. For example, spread `targets.move` onto your own selection button inside the image frame.

```tsx
import { useImageCrop } from "onyxia/image-crop";

const { selection, targets } = useImageCrop(cropOptions);
<button
  {...targets.move}
  style={{
    ...targets.move.style,
    position: "absolute",
    left: selection.x,
    top: selection.y,
    width: selection.width,
    height: selection.height,
  }}
/>;
```
