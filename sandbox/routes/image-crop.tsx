import { createCenteredCrop, getCropPixelBounds, ImageCrop, type ImageCropProps, type PixelCrop, useImageCrop } from "onyxia/image-crop";
import { useState } from "react";

const image = { width: 640, height: 400 };
const initial: PixelCrop = { unit: "px", x: 100, y: 80, width: 160, height: 160 };

export default function ImageCropExample() {
  const [crop, setCrop] = useState(initial);
  const [completed, setCompleted] = useState<PixelCrop>();
  const [applied, setApplied] = useState<PixelCrop | null>(null);
  const [disabled, setDisabled] = useState(false);

  const [custom, setCustom] = useState(false);
  const Editor = custom ? CustomCrop : ImageCrop;

  return (
    <main style={{ padding: 16 }}>
      <h1>Image crop</h1>
      <p>Drag the selection or its handles. Use the arrow keys when a target has focus.</p>
      <Editor
        src="/image-crop-fixture.png"
        alt="Color grid"
        width={320}
        height={260}
        imageWidth={image.width}
        imageHeight={image.height}
        aspect={1}
        minWidth={64}
        crop={crop}
        onChange={setCrop}
        onComplete={setCompleted}
        onCancel={setCrop}
        disabled={disabled}
        ruleOfThirds
      />
      <button type="button" onClick={() => setDisabled(!disabled)}>
        {disabled ? "Enable editing" : "Disable editing"}
      </button>
      <button type="button" onClick={() => setCustom(!custom)}>
        {custom ? "Show default cropper" : "Show custom cropper"}
      </button>
      <button type="button" disabled={disabled} onClick={() => setCrop(createCenteredCrop(image, { aspect: 1 }))}>
        Fit square
      </button>
      <button type="button" onClick={() => setApplied(getCropPixelBounds(crop, image))}>
        Use crop
      </button>
      {applied && <p role="status">Export bounds {describeCrop(applied)}</p>}
      <p data-testid="crop">{describeCrop(crop)}</p>
      <p data-testid="completed">{completed ? describeCrop(completed) : "No completed edit"}</p>
    </main>
  );
}

function describeCrop(crop: PixelCrop) {
  return [crop.x, crop.y, crop.width, crop.height].map(Math.round).join(", ");
}

function CustomCrop(props: ImageCropProps) {
  const { frame, selection, targets, getHandleFrame } = useImageCrop({
    ...props,
    sourceKey: props.src,
  });
  const corner = getHandleFrame("se", 32);

  return (
    <div style={{ position: "relative", width: props.width, height: props.height, backgroundColor: "#112727" }}>
      <div style={{ position: "absolute", left: frame.x, top: frame.y, width: frame.width, height: frame.height }}>
        <img src={props.src} alt={props.alt} style={{ display: "block", width: frame.width, height: frame.height }} />
        <button {...targets.move} style={{
          ...targets.move.style,
          position: "absolute", left: selection.x, top: selection.y,
          width: selection.width, height: selection.height, boxSizing: "border-box",
          border: "2px dashed #98ffbe", backgroundColor: "rgba(28, 90, 56, 0.35)",
        }} />
        <button {...targets.se} style={{
          ...targets.se.style,
          position: "absolute", left: corner.x, top: corner.y,
          width: corner.width, height: corner.height, borderRadius: 16,
          backgroundColor: "#98ffbe", border: "2px solid #112727",
        }} />
      </div>
    </div>
  );
}
