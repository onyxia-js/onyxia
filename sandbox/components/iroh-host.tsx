import { One } from 'one'
import {
  type Attachment,
  createAttachment,
  getFileCapabilities,
  pick,
  release,
  saveAttachmentAs,
  storeAttachment,
} from 'onyxia/files'
import { useEffect, useRef } from 'react'
import sampleVideo from '../public/video/iroh-sample.mp4'
import { desktopIrohURL } from './iroh-desktop-url'
import { watchDesktopVideo } from './iroh-desktop-playback'
import { type InviteQr, sampleVideoType } from './iroh-format'

export const scanByCamera = One.platform === 'ios' || One.platform === 'android'
export const saveLabel = 'Save'
export function transferAvailable() {
  return true
}

export function initialInvite(): string | undefined {
  return undefined
}

export function inviteURL(params: URLSearchParams) {
  return `onyxia-sandbox:///iroh-transfer#${params}`
}

export async function sampleAttachment(signal: AbortSignal, maxBytes: number) {
  const url = new URL(sampleVideo)
  const response = await fetch(url, { signal })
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
  const active = useRef<AbortController>(undefined)
  useEffect(() => () => active.current?.abort(), [])
  async function openPicker() {
    if (active.current) return
    const controller = new AbortController()
    active.current = controller
    try {
      const result = await pick({
        maxFiles: 1,
        maxFileBytes: maxBytes,
        signal: controller.signal,
      })
      if (result.status === 'picked') {
        if (controller.signal.aborted) await release(result.attachments[0])
        else choose(result.attachments[0])
      } else if (result.status !== 'cancelled') {
        fail(
          result.status === 'rejected'
            ? 'Choose one file up to 20 MB.'
            : 'This device has no file picker.',
        )
      }
    } catch {
      if (!controller.signal.aborted) fail('The file picker could not open.')
    } finally {
      active.current = undefined
    }
  }
  return { openPicker, picker: null }
}

export async function saveAttachment(file: Attachment, maxBytes: number) {
  if (getFileCapabilities().saveAs) {
    const result = await saveAttachmentAs(file, { maxBytes })
    if (result !== 'unsupported')
      return result === 'saved' ? 'File saved' : undefined
  }
  const result = await storeAttachment(file, { maxBytes })
  if (result.status !== 'stored')
    throw new Error('This device could not save the file.')
  return 'File saved in the sandbox'
}

export function canWatch(mimeType?: string) {
  return (
    (One.platform === 'linux' || One.platform === 'windows') &&
    mimeType === sampleVideoType &&
    !!desktopIrohURL()
  )
}

export const watchVideo = watchDesktopVideo

export function VideoSurface({
  url,
  className,
}: {
  url: string
  className?: string
}) {
  return (
    <div className={className}>
      <button type="button" onClick={() => void One.Linking.open(url)}>
        Open video in browser
      </button>
    </div>
  )
}

export async function createQr(invite: string): Promise<InviteQr> {
  const { create } = await import('qrcode')
  const { modules } = create(invite)
  const margin = 4
  let path = ''
  for (let row = 0; row < modules.size; row++) {
    for (let column = 0; column < modules.size; column++) {
      if (modules.get(row, column))
        path += `M${column + margin} ${row + margin}h1v1h-1z`
    }
  }
  return { path, size: modules.size + margin * 2 }
}

export function QrCode({
  code,
  className,
}: {
  code: InviteQr
  className?: string
}) {
  if (!('path' in code)) return null
  return (
    <svg
      className={className}
      viewBox={`0 0 ${code.size} ${code.size}`}
      width={320}
      height={320}
      role="img"
      aria-label="File transfer invite QR code"
    >
      <rect width={code.size} height={code.size} fill="white" />
      <path d={code.path} fill="black" />
    </svg>
  )
}
