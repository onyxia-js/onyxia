---
hype: 70
---

### Select an image crop

Build an image crop selector with freeform or aspect-locked resizing, pointer and keyboard controls, and coordinates in original-image pixels. Use the default selector or build a custom interface with the headless hook.

```tsx
import { useState } from "react";
import { ImageCrop, createCenteredCrop, type Crop } from "onyxia/image-crop";

export function AvatarCrop() {
  const [crop, setCrop] = useState<Crop>(() =>
    createCenteredCrop({ width: 640, height: 480 }, { aspect: 1 }),
  );

  return (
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
      onComplete={(selection) => console.log(selection)}
    />
  );
}
```

See the [image-crop usage guide](https://github.com/onyxia-js/onyxia/blob/main/src/image-crop/README.md).
