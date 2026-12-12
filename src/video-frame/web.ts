import type { VideoFrame, VideoFrameOptions } from 'onyxia/video-frame/types.js'
import { VideoFrameError } from 'onyxia/video-frame/types.js'

export async function extractWebFrame(
  options: VideoFrameOptions,
): Promise<VideoFrame> {
  const { source, signal } = options

  if (typeof document === 'undefined') {
    throw new VideoFrameError('unsupported', 'A browser document is required')
  }

  const browserDocument = document as unknown as {
    createElement(tag: 'video'): HTMLVideoElement & {
      preload: string
      src: string
      readyState: number
      load(): void
    }
    createElement(tag: 'canvas'): HTMLCanvasElement & {
      getContext(kind: '2d'): {
        drawImage(
          video: HTMLVideoElement,
          x: number,
          y: number,
          width: number,
          height: number,
        ): void
      } | null
      toBlob(
        callback: (blob: Blob | null) => void,
        type: string,
        quality?: number,
      ): void
    }
  }

  const video = browserDocument.createElement('video')
  const objectUrl =
    'blob' in source ? URL.createObjectURL(source.blob) : undefined

  const uri = objectUrl ?? ('uri' in source ? source.uri : '')

  if (!uri.startsWith('blob:')) {
    if (objectUrl) {
      URL.revokeObjectURL(objectUrl)
    }

    throw new VideoFrameError(
      'invalid-argument',
      'A local Blob or blob URL is required',
    )
  }

  const abort = () => new DOMException('Extraction aborted', 'AbortError')
  const wait = (event: string) =>
    new Promise<void>((resolve, reject) => {
      const cleanup = () => {
        video.removeEventListener(event, done)
        video.removeEventListener('error', failed)
        signal?.removeEventListener('abort', cancelled)
      }

      const done = () => {
        cleanup()
        resolve()
      }

      const failed = () => {
        cleanup()
        reject(new VideoFrameError('decode-failed', 'Could not decode video'))
      }

      const cancelled = () => {
        cleanup()
        reject(abort())
      }

      if (signal?.aborted) {
        return cancelled()
      }

      video.addEventListener(event, done, { once: true })
      video.addEventListener('error', failed, { once: true })
      signal?.addEventListener('abort', cancelled, { once: true })
    })

  try {
    video.preload = 'auto'

    const loaded = wait('loadedmetadata')

    video.src = uri
    await loaded
    if (
      Number.isFinite(video.duration) &&
      options.timeMs >= video.duration * 1000
    ) {
      throw new VideoFrameError(
        'time-out-of-range',
        'Requested time is outside the video',
      )
    }

    if (video.readyState < 2) {
      await wait('loadeddata')
    }

    if (options.timeMs !== 0) {
      const seeked = wait('seeked')

      video.currentTime = options.timeMs / 1000
      await seeked
    }

    if (!video.videoWidth || !video.videoHeight) {
      throw new VideoFrameError(
        'decode-failed',
        'Video has no frame dimensions',
      )
    }

    const scale = Math.min(
      1,
      options.maxWidth / video.videoWidth,
      options.maxHeight / video.videoHeight,
    )

    const width = Math.max(1, Math.floor(video.videoWidth * scale))
    const height = Math.max(1, Math.floor(video.videoHeight * scale))
    const canvas = browserDocument.createElement('canvas')

    canvas.width = width
    canvas.height = height

    const context = canvas.getContext('2d')

    if (!context) {
      throw new VideoFrameError('unsupported', 'Canvas is unavailable')
    }

    context.drawImage(video, 0, 0, width, height)

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/jpeg', options.quality),
    )

    if (signal?.aborted) {
      throw abort()
    }

    if (blob?.type !== 'image/jpeg') {
      throw new VideoFrameError('encode-failed', 'Could not encode JPEG')
    }

    const bytes = new Uint8Array(await blob.arrayBuffer())

    if (signal?.aborted) {
      throw abort()
    }

    return { bytes, mimeType: 'image/jpeg', width, height }
  } finally {
    video.removeAttribute('src')
    video.load()
    if (objectUrl) {
      URL.revokeObjectURL(objectUrl)
    }
  }
}
