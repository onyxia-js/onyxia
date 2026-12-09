import { ImageCrop, type PixelCrop } from "onyxia/image-crop";
import { useState } from "react";

const initial: PixelCrop = { unit: "px", x: 100, y: 80, width: 160, height: 160 };

export default function ImageCropExample() {
  const [crop, setCrop] = useState(initial);
  const [completed, setCompleted] = useState<PixelCrop>();
  const [disabled, setDisabled] = useState(false);

  return (
    <main style={{ padding: 16 }}>
      <h1>Image crop</h1>
      <p>Drag the selection or its handles. Use the arrow keys when a target has focus.</p>
      <ImageCrop
        src="/image-crop-fixture.png"
        alt="Color grid"
        width={320}
        height={260}
        imageWidth={640}
        imageHeight={400}
        aspect={1}
        minWidth={64}
        crop={crop}
        onChange={setCrop}
        onComplete={setCompleted}
        disabled={disabled}
        ruleOfThirds
      />
      <button type="button" onClick={() => setDisabled(!disabled)}>
        {disabled ? "Enable editing" : "Disable editing"}
      </button>
      <p data-testid="crop">{describeCrop(crop)}</p>
      <p data-testid="completed">{completed ? describeCrop(completed) : "No completed edit"}</p>
    </main>
  );
}

function describeCrop(crop: PixelCrop) {
  return [crop.x, crop.y, crop.width, crop.height].map(Math.round).join(", ");
}
