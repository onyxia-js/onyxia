import { sampleVideoType } from './iroh-format'

export function canWatch(offerType?: string) {
  return (
    offerType === sampleVideoType &&
    typeof MediaSource !== 'undefined' &&
    MediaSource.isTypeSupported(offerType)
  )
}

export async function watchVideo(
  source: ReadableStream<Uint8Array>,
  signal: AbortSignal,
  show: (url: string) => void,
) {
  const media = new MediaSource()
  const opened = waitFor(media, 'sourceopen', signal)
  show(URL.createObjectURL(media))
  await opened

  const buffer = media.addSourceBuffer(sampleVideoType)
  const reader = source.getReader()
  try {
    for (;;) {
      signal.throwIfAborted()
      const { done, value } = await reader.read()
      if (done) break
      buffer.appendBuffer(value.slice())
      await waitFor(buffer, 'updateend', signal)
    }
    media.endOfStream()
  } finally {
    reader.releaseLock()
  }
}

function waitFor(target: EventTarget, event: string, signal: AbortSignal) {
  signal.throwIfAborted()
  return new Promise<void>((resolve, reject) => {
    function dispose() {
      target.removeEventListener(event, complete)
      target.removeEventListener('error', fail)
      signal.removeEventListener('abort', abort)
    }
    function complete() {
      dispose()
      resolve()
    }
    function fail() {
      dispose()
      reject(
        new Error(
          'This video could not be played. Try receiving it as a file.',
        ),
      )
    }
    function abort() {
      dispose()
      reject(signal.reason)
    }
    target.addEventListener(event, complete, { once: true })
    target.addEventListener('error', fail, { once: true })
    signal.addEventListener('abort', abort, { once: true })
  })
}

export function VideoSurface({
  url,
  className,
}: {
  url: string
  className?: string
}) {
  return (
    <video
      className={className}
      src={url}
      controls
      autoPlay
      muted
      playsInline
      aria-label="Incoming video"
    />
  )
}
