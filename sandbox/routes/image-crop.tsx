import { getImageSize, One, platform, useWindowSize } from "one";
import {
  constrainCrop,
  createCenteredCrop,
  getCropPixelBounds,
  ImageCrop,
  type ImageCropActions,
  type ImageCropProps,
  type PixelCrop,
  useImageCrop,
} from "onyxia/image-crop";
import { useEffect, useRef, useState } from "react";
import sampleSrc from "../assets/image-crop-fixture.png";

const sample = {
  src: sampleSrc,
  alt: "Color grid",
  width: 640,
  height: 400,
};
const minimum = 64;
const formats = [
  { label: "Square", ratio: 1 },
  { label: "Landscape", ratio: 16 / 9 },
  { label: "Portrait", ratio: 4 / 5 },
] as const;
type CropFormat = (typeof formats)[number];
const initial: PixelCrop = {
  unit: "px",
  x: 100,
  y: 80,
  width: 160,
  height: 160,
};

export default function ImageCropExample() {
  return <CropExample />;
}

export function CropExample({
  discoverSampleSize = false,
}: {
  discoverSampleSize?: boolean;
}) {
  const { width: windowWidth } = useWindowSize();
  const viewportWidth =
    windowWidth > 0 ? Math.max(0, Math.min(320, windowWidth - 32)) : 288;
  const [image, setImage] = useState(
    discoverSampleSize ? { ...sample, width: 0, height: 0 } : sample,
  );
  const hasImageSize = image.width > 0 && image.height > 0;
  const [picking, setPicking] = useState(false);
  const [pickerError, setPickerError] = useState(false);
  const [imageError, setImageError] = useState(false);
  const pickerRequest = useRef<AbortController | null>(null);
  const imageUrl = useRef(sample.src);
  const [crop, setCrop] = useState(initial);
  const [resetKey, setResetKey] = useState(0);
  const [format, setFormat] = useState<CropFormat>(formats[0]);
  const [completed, setCompleted] = useState<PixelCrop>();
  const [applied, setApplied] = useState<PixelCrop | null>(null);
  const [disabled, setDisabled] = useState(false);

  const [custom, setCustom] = useState(false);
  const Editor = custom ? CustomCrop : ImageCrop;

  useEffect(() => {
    return () => {
      pickerRequest.current?.abort();
      releaseImageUrl(imageUrl.current);
    };
  }, []);

  function selectImage(next: typeof sample, nextCrop: PixelCrop) {
    const previousUrl = imageUrl.current;
    imageUrl.current = next.src;
    setImage(next);
    setCrop(nextCrop);
    setCompleted(undefined);
    setApplied(null);
    setImageError(false);
    setPickerError(false);
    if (previousUrl !== next.src) releaseImageUrl(previousUrl);
  }

  function changeFormat(next: CropFormat) {
    if (next === format) return;
    const constraints = { aspect: next.ratio, minWidth: minimum };
    const fitted = constrainCrop(crop, image, constraints);
    setFormat(next);
    setCrop(
      constrainCrop(
        {
          ...fitted,
          x: crop.x + (crop.width - fitted.width) / 2,
          y: crop.y + (crop.height - fitted.height) / 2,
        },
        image,
        constraints,
      ),
    );
    setCompleted(undefined);
    setApplied(null);
  }

  function fitCrop(maxWidth?: number) {
    setResetKey((key) => key + 1);
    setCrop(createCenteredCrop(image, { aspect: format.ratio, maxWidth }));
    setCompleted(undefined);
    setApplied(null);
  }

  async function chooseImage() {
    if (pickerRequest.current) return;
    const request = new AbortController();
    pickerRequest.current = request;
    setPicking(true);
    setPickerError(false);

    let temporaryUri: string | undefined;
    try {
      const result = await One.ImagePicker.launchLibrary({
        mediaTypes: "images",
        selectionLimit: 1,
      });
      if (result.canceled) return;
      const asset = result.assets[0];
      if (!asset) return;
      temporaryUri = asset.uri;
      if (request.signal.aborted) return;
      const size =
        asset.width > 0 && asset.height > 0
          ? asset
          : await getImageSize(asset.uri);
      if (request.signal.aborted) return;

      selectImage(
        {
          src: asset.uri,
          alt: "Selected photo",
          width: size.width,
          height: size.height,
        },
        createCenteredCrop(size, { aspect: format.ratio }),
      );
      temporaryUri = undefined;
    } catch {
      if (!request.signal.aborted) setPickerError(true);
    } finally {
      if (temporaryUri) releaseImageUrl(temporaryUri);
      pickerRequest.current = null;
      if (!request.signal.aborted) setPicking(false);
    }
  }

  return (
    <main
      style={{
        padding: 16,
        paddingTop: "calc(16px + env(safe-area-inset-top))",
        paddingBottom: "calc(16px + env(safe-area-inset-bottom))",
      }}
    >
      <h1>Image crop</h1>
      <p>
        Drag the selection or its handles. Use the arrow keys when a target has
        focus.
      </p>
      <button type="button" onClick={chooseImage} disabled={picking}>
        Choose photo
      </button>
      {image.src !== sample.src && (
        <button
          type="button"
          disabled={picking}
          onClick={() => {
            setFormat(formats[0]);
            selectImage(sample, initial);
          }}
        >
          Restore sample
        </button>
      )}
      {picking && <p role="status">Opening photo…</p>}
      {pickerError && <p role="alert">Could not open that photo.</p>}
      {imageError && <p role="alert">Could not display this photo.</p>}
      <Editor
        id="photo-crop"
        aria-label="Photo crop"
        src={image.src}
        alt={image.alt}
        width={viewportWidth}
        height={260}
        imageWidth={image.width}
        imageHeight={image.height}
        aspect={format.ratio}
        minWidth={minimum}
        crop={crop}
        resetKey={resetKey}
        onChange={setCrop}
        onComplete={setCompleted}
        onCancel={setCrop}
        disabled={disabled}
        onImageLoad={(size) => {
          setImage((current) =>
            current.src === image.src && (!current.width || !current.height)
              ? { ...current, ...size }
              : current,
          );
        }}
        onImageError={() => {
          if (imageUrl.current === image.src) setImageError(true);
        }}
        ruleOfThirds
        renderControls={renderCropControls}
      />
      <div role="group" aria-label="Crop format">
        {formats.map((option) => (
          <button
            key={option.label}
            type="button"
            aria-pressed={format === option}
            disabled={disabled || picking || !hasImageSize}
            onClick={() => changeFormat(option)}
          >
            {option.label}
          </button>
        ))}
      </div>
      <button type="button" onClick={() => setDisabled(!disabled)}>
        {disabled ? "Enable editing" : "Disable editing"}
      </button>
      <button
        type="button"
        disabled={!hasImageSize}
        onClick={() => setCustom(!custom)}
      >
        {custom ? "Show default cropper" : "Show custom cropper"}
      </button>
      <button
        type="button"
        disabled={disabled || !hasImageSize}
        onClick={() => fitCrop()}
      >
        {format === formats[0] ? "Fit square" : "Fit crop"}
      </button>
      <button
        type="button"
        disabled={disabled || !hasImageSize}
        onClick={() => fitCrop(minimum)}
      >
        {format === formats[0] ? "Fit small square" : "Fit small crop"}
      </button>
      <button
        type="button"
        disabled={imageError || !hasImageSize}
        onClick={() => setApplied(getCropPixelBounds(crop, image))}
      >
        Use crop
      </button>
      {applied && (
        <p role="status">{`Export bounds ${describeCrop(applied)}`}</p>
      )}
      <p data-testid="crop">{describeCrop(crop)}</p>
      <p data-testid="completed">
        {completed ? describeCrop(completed) : "No completed edit"}
      </p>
    </main>
  );
}

function releaseImageUrl(src: string) {
  if (platform === "web" && src.startsWith("blob:")) URL.revokeObjectURL(src);
}

function describeCrop(crop: PixelCrop) {
  return [crop.x, crop.y, crop.width, crop.height].map(Math.round).join(", ");
}

function CustomCrop(props: ImageCropProps) {
  const editor = useImageCrop({
    ...props,
    sourceKey: props.src,
  });
  const { frame, selection, targets, getHandleFrame } = editor;
  const corner = getHandleFrame("se", 32);

  return (
    <>
      <fieldset
        id={props.id}
        aria-label={props["aria-label"]}
        style={{
          position: "relative",
          width: props.width,
          height: props.height,
          margin: 0,
          padding: 0,
          border: 0,
          minWidth: 0,
          backgroundColor: "#112727",
        }}
      >
        <div
          style={{
            position: "absolute",
            left: frame.x,
            top: frame.y,
            width: frame.width,
            height: frame.height,
          }}
        >
          <img
            key={props.src}
            src={props.src}
            onError={() => props.onImageError?.("Could not load image")}
            alt={props.alt}
            style={{
              width: frame.width,
              height: frame.height,
            }}
          />
          <button
            {...targets.move}
            style={{
              ...targets.move.style,
              position: "absolute",
              left: selection.x,
              top: selection.y,
              width: selection.width,
              height: selection.height,
              boxSizing: "border-box",
              border: "2px dashed #98ffbe",
              backgroundColor: "rgba(28, 90, 56, 0.35)",
            }}
          />
          <button
            {...targets.se}
            style={{
              ...targets.se.style,
              position: "absolute",
              left: corner.x,
              top: corner.y,
              width: corner.width,
              height: corner.height,
              borderRadius: 16,
              backgroundColor: "#98ffbe",
              border: "2px solid #112727",
            }}
          />
        </div>
      </fieldset>
      {props.renderControls?.(editor)}
    </>
  );
}

function renderCropControls({ disabled, nudge }: ImageCropActions) {
  return (
    <div
      role="group"
      aria-label="Crop adjustments"
      style={{ display: "flex", flexWrap: "wrap", gap: 8 }}
    >
      <button
        type="button"
        disabled={disabled}
        onClick={() => nudge("move", -8, 0)}
      >
        Move left
      </button>
      <button
        type="button"
        disabled={disabled}
        onClick={() => nudge("move", 8, 0)}
      >
        Move right
      </button>
      <button
        type="button"
        disabled={disabled}
        onClick={() => nudge("move", 0, -8)}
      >
        Move up
      </button>
      <button
        type="button"
        disabled={disabled}
        onClick={() => nudge("move", 0, 8)}
      >
        Move down
      </button>
      <button
        type="button"
        disabled={disabled}
        onClick={() => nudge("se", -8, -8)}
      >
        Shrink crop
      </button>
      <button
        type="button"
        disabled={disabled}
        onClick={() => nudge("se", 8, 8)}
      >
        Grow crop
      </button>
    </div>
  );
}
