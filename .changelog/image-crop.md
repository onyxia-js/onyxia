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

Use `createCenteredCrop(image, { aspect: 1 })` to initialize a square selection, and `getCropPixelBounds(crop, image)` to prepare whole-pixel bounds for a separate encoder. Pass `onCancel={setCrop}` to restore the selection when a drag is interrupted.

Small selections keep their move and resize targets reachable. Custom editors can call `editor.nudge("move", 8, 0)` from a button to move eight original-image pixels, including when users prefer tapping over dragging.

The default selector reports image load and display errors through `onImageLoad` and `onImageError`. The sandbox can now pick a photo, start a centered crop using its dimensions, and restore the sample.

Aspect-locked corners resize smoothly even when the pointer moves away from the aspect diagonal.

An extra touch on the active crop target cancels the drag so it cannot take over and commit the selection.

The sandbox shows how to switch between square, landscape, and portrait presets while keeping the current crop center.

Pass `id="avatar-crop"` and `aria-label="Avatar crop"` to identify and name the default editor group.

Percentage edges that land on a whole pixel stay exact when calculating export bounds. Aspect-locked selections respect the height ceiling before export rounding.

Use `renderControls={({ nudge }) => …}` to add tap or keyboard controls beside the default viewport without rebuilding the editor.

On the web, Escape restores the starting selection during a drag even when keyboard focus is on another control.

Pass `imageWidth={0}` and `imageHeight={0}` to preview a source before its dimensions are known. Use `onImageLoad` to supply the decoded size and enable editing.

Change `resetKey` alongside an app-driven crop reset or undo to prevent a pending drag from overwriting the replacement.

The web sandbox shows how to hand the edited selection to an app-owned PNG encoder and offer the result as a download.

Aspect-locked resizes that leave the selection the same size preserve whole-pixel export edges, including when a size limit stops the handle.
