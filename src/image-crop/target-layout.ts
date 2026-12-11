import type { CropHandle, ImageFrame, Size } from 'onyxia/image-crop/types.js'

type ResizeHandle = Exclude<CropHandle, 'move'>

export function getCropHandleFrame(
  frame: Size,
  selection: ImageFrame,
  handle: ResizeHandle,
  size: number,
): ImageFrame {
  const x =
    selection.x +
    selection.width *
      (handle.includes('w') ? 0 : handle.includes('e') ? 1 : 0.5)

  const y =
    selection.y +
    selection.height *
      (handle.includes('n') ? 0 : handle.includes('s') ? 1 : 0.5)

  const hitSize = Number.isFinite(size) ? Math.max(0, size) : 20
  const width = Math.min(hitSize, frame.width)
  const height = Math.min(hitSize, frame.height)

  return {
    x: Math.max(0, Math.min(x - width / 2, frame.width - width)),
    y: Math.max(0, Math.min(y - height / 2, frame.height - height)),
    width,
    height,
  }
}

export function getDefaultCropTargetLayout(frame: Size, selection: ImageFrame) {
  const size = Math.min(24, frame.width / 3, frame.height / 3)
  const width = Math.max(selection.width, 3 * size)
  const height = Math.max(selection.height, 3 * size)
  // Keep three rows and columns of reachable targets even when the crop
  // shrinks to a line or point. The outline still shows the actual crop.
  const move = {
    x: Math.max(
      0,
      Math.min(
        selection.x - (width - selection.width) / 2,
        frame.width - width,
      ),
    ),
    y: Math.max(
      0,
      Math.min(
        selection.y - (height - selection.height) / 2,
        frame.height - height,
      ),
    ),
    width,
    height,
  }

  return {
    move,
    resize: (handle: ResizeHandle) =>
      getCropHandleFrame(frame, move, handle, size),
  }
}
