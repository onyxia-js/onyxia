import {
  type Attachment,
  attachFiles,
  createAttachment,
  downloadAttachment,
} from 'onyxia/files'
import { useRef } from 'react'
import { type InviteQr, sampleVideoType } from './iroh-format'
export { canWatch, VideoSurface } from './IrohVideo'
import { watchVideo as watchInBrowser } from './IrohVideo'

export const scanByCamera = false
export const saveLabel = 'Download'
export function transferAvailable() {
  return window.isSecureContext
}

export function initialInvite() {
  if (!window.location.hash) return
  const invite = window.location.href
  window.history.replaceState(
    null,
    '',
    window.location.pathname + window.location.search,
  )
  return invite
}

export function inviteURL(params: URLSearchParams) {
  const url = new URL(window.location.pathname, window.location.origin)
  url.hash = params.toString()
  return url.href
}

export async function sampleAttachment(signal: AbortSignal, maxBytes: number) {
  const response = await fetch('/video/iroh-sample.mp4', { signal })
  if (!response.ok) throw new Error('The sample video could not be loaded.')
  const bytes = new Uint8Array(await response.arrayBuffer())
  if (bytes.length > maxBytes)
    throw new Error('The sample video exceeds the transfer limit.')
  return createAttachment('Sample video.mp4', bytes, {
    mimeType: sampleVideoType,
    signal,
  })
}

export function useFilePicker(
  maxBytes: number,
  choose: (file: Attachment) => void,
  fail: (message: string) => void,
) {
  const input = useRef<HTMLInputElement>(null)
  const picker = (
    <input
      ref={input}
      type="file"
      hidden
      onChange={(event) => {
        const files = event.currentTarget.files
        if (files?.length) {
          const result = attachFiles(files, {
            maxFiles: 1,
            maxFileBytes: maxBytes,
          })
          if (result.status === 'attached') choose(result.attachments[0])
          else fail('Choose one file up to 20 MB.')
        }
        event.currentTarget.value = ''
      }}
    />
  )
  return { openPicker: () => input.current?.click(), picker }
}

export async function saveAttachment(file: Attachment, _maxBytes: number) {
  if (downloadAttachment(file) === 'unsupported')
    throw new Error('This browser could not download the file.')
}

export function watchVideo(
  source: ReadableStream<Uint8Array>,
  _size: number,
  signal: AbortSignal,
  show: (url: string, dispose: () => void) => void,
) {
  return watchInBrowser(source, signal, (url) =>
    show(url, () => URL.revokeObjectURL(url)),
  )
}

export async function createQr(invite: string): Promise<InviteQr> {
  const { toDataURL } = await import('qrcode')
  return { src: await toDataURL(invite, { width: 320, margin: 4 }) }
}

export function QrCode({
  code,
  className,
}: {
  code: InviteQr
  className?: string
}) {
  if (!('src' in code)) return null
  return (
    <img
      className={className}
      src={code.src}
      alt="File transfer invite QR code"
      width={320}
      height={320}
    />
  )
}
