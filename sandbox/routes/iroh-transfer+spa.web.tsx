import type { Endpoint } from '@daviroo/iroh-web'
import {
  type Attachment,
  attachFiles,
  downloadAttachment,
  release,
} from 'onyxia/files'
import {
  createTransferSecret,
  type FileOffer,
  type StreamAcceptance,
  transferAlpn,
  transferFile,
} from 'onyxia/iroh'
import { useCallback, useEffect, useRef, useState } from 'react'
import {
  canWatch,
  sampleVideoType,
  watchVideo,
} from '../components/IrohVideo.web.ts'
import styles from './iroh-transfer.module.css'

const maxBytes = 20 * 1024 * 1024
const invitationTime = 5 * 60_000

type Direction = 'send' | 'receive'
type Invite = { ticket: string; secret: string; guest: Direction }
type Screen =
  | { phase: 'ready' }
  | { phase: 'connecting' }
  | { phase: 'invite'; url: string; qr: string; guest: Direction }
  | { phase: 'waiting'; sending: boolean }
  | {
      phase: 'approval'
      offer: FileOffer
      reply(accepted: boolean | 'watch'): void
    }
  | { phase: 'transfer'; bytes: number; total: number }
  | { phase: 'complete'; message: string; file?: Attachment }
  | { phase: 'failed'; message: string }

function readInvite(url: URL): Invite {
  const params = new URLSearchParams(url.hash.slice(1))
  const ticket = params.get('peer')
  const secret = params.get('invite')
  const guest = params.get('guest')
  if (
    !ticket?.startsWith('endpoint') ||
    ticket.length > 2000 ||
    !secret ||
    !/^[a-f0-9]{48}$/.test(secret) ||
    (guest !== 'send' && guest !== 'receive')
  ) {
    throw new Error('This invite is incomplete. Ask for a new invite.')
  }
  return { ticket, secret, guest }
}

export default function IrohExample() {
  const [screen, setScreen] = useState<Screen>({ phase: 'ready' })
  const [videoUrl, setVideoUrl] = useState<string>()
  const [guestInvite, setGuestInvite] = useState<Invite>()
  const [selected, setSelected] = useState<Attachment>()
  const [choosing, setChoosing] = useState(false)
  const [paste, setPaste] = useState('')
  const [copied, setCopied] = useState(false)
  const fileInput = useRef<HTMLInputElement>(null)
  const localFile = useRef<Attachment>(undefined)
  const playbackUrl = useRef<string>(undefined)
  const receivedFile = useRef<Attachment>(undefined)
  const operation = useRef<AbortController>(undefined)

  useEffect(() => {
    if (window.location.hash) {
      try {
        setGuestInvite(readInvite(new URL(window.location.href)))
      } catch (error) {
        setScreen({ phase: 'failed', message: (error as Error).message })
      }
      window.history.replaceState(
        null,
        '',
        window.location.pathname + window.location.search,
      )
    }
    return () => {
      operation.current?.abort()
      if (playbackUrl.current) URL.revokeObjectURL(playbackUrl.current)
      if (localFile.current) void release(localFile.current)
      if (receivedFile.current) void release(receivedFile.current)
    }
  }, [])

  const start = useCallback(
    async (
      direction: Direction,
      invite?: Invite,
      attachment?: Attachment,
      sample = false,
    ) => {
      if (operation.current || (direction === 'send' && !attachment && !sample))
        return
      if (!window.isSecureContext) {
        setScreen({
          phase: 'failed',
          message: 'Open this page over HTTPS to transfer files.',
        })
        return
      }
      if (receivedFile.current) {
        void release(receivedFile.current)
        receivedFile.current = undefined
      }
      if (playbackUrl.current) {
        URL.revokeObjectURL(playbackUrl.current)
        playbackUrl.current = undefined
        setVideoUrl(undefined)
      }
      const controller = new AbortController()
      const { signal } = controller
      operation.current = controller
      setCopied(false)
      setScreen({ phase: 'connecting' })

      let endpoint: Endpoint | undefined
      const closeEndpoint = () => {
        if (endpoint) void endpoint.close()
      }
      signal.addEventListener('abort', closeEndpoint, { once: true })
      const timeout = setTimeout(
        () =>
          controller.abort(
            new Error('The invite or transfer timed out. Try again.'),
          ),
        invitationTime,
      )

      try {
        if (sample) {
          const response = await fetch('/video/iroh-sample.mp4', { signal })
          if (!response.ok)
            throw new Error('The sample video could not be loaded.')
          const file = new File([await response.blob()], 'Sample video.mp4', {
            type: sampleVideoType,
          })
          signal.throwIfAborted()
          const result = attachFiles([file], {
            maxFiles: 1,
            maxFileBytes: maxBytes,
          })
          if (result.status !== 'attached')
            throw new Error('The sample video could not be opened.')
          if (localFile.current) void release(localFile.current)
          attachment = result.attachments[0]
          localFile.current = attachment
          setSelected(attachment)
        }
        const { Endpoint } = await import('@daviroo/iroh-web')
        endpoint = await Endpoint.bindLookupOnly({
          alpns: invite ? [] : [transferAlpn],
        })
        signal.throwIfAborted()
        const secret = invite?.secret ?? createTransferSecret()
        if (!invite) {
          await endpoint.online()
          signal.throwIfAborted()
          const guest = direction === 'send' ? 'receive' : 'send'
          const url = new URL(window.location.pathname, window.location.origin)
          url.hash = new URLSearchParams({
            peer: endpoint.addr.toTicket(),
            invite: secret,
            guest,
          }).toString()
          const { toDataURL } = await import('qrcode')
          const qr = await toDataURL(url.href, { width: 320, margin: 4 })
          signal.throwIfAborted()
          setScreen({ phase: 'invite', url: url.href, qr, guest })
        }
        const connection = invite
          ? await endpoint.connect(invite.ticket, transferAlpn)
          : await endpoint.accept()
        signal.throwIfAborted()
        if (!connection) throw new Error('The invite closed. Try again.')

        const result = await transferFile(connection, {
          side: invite ? 'guest' : 'host',
          secret,
          signal,
          maxBytes,
          onPaired: () =>
            setScreen({ phase: 'waiting', sending: direction === 'send' }),
          onProgress: (bytes, total) =>
            setScreen({ phase: 'transfer', bytes, total }),
          ...(attachment
            ? { attachment }
            : {
                accept(offer: FileOffer) {
                  return new Promise<boolean | StreamAcceptance>((reply) => {
                    setScreen({
                      phase: 'approval',
                      offer,
                      reply(accepted) {
                        setScreen({ phase: 'waiting', sending: false })
                        reply(
                          accepted === 'watch'
                            ? {
                                consume: (source) =>
                                  watchVideo(source, signal, (url) => {
                                    playbackUrl.current = url
                                    setVideoUrl(url)
                                  }),
                              }
                            : accepted,
                        )
                      },
                    })
                  })
                },
              }),
        })

        setGuestInvite(undefined)
        if (result.status === 'received') {
          if (signal.aborted) {
            await release(result.attachment)
            signal.throwIfAborted()
          }
          receivedFile.current = result.attachment
          setScreen({
            phase: 'complete',
            message: 'File received',
            file: result.attachment,
          })
        } else {
          setScreen({
            phase: 'complete',
            message:
              result.status === 'sent'
                ? 'File sent'
                : result.status === 'streamed'
                  ? 'Video received'
                  : 'File declined',
          })
        }
      } catch (error) {
        if (playbackUrl.current) {
          URL.revokeObjectURL(playbackUrl.current)
          playbackUrl.current = undefined
          setVideoUrl(undefined)
        }
        const cause = signal.aborted ? signal.reason : error
        const message =
          cause instanceof Error && cause.name !== 'IrohError'
            ? cause.message
            : 'The connection ended. Ask for a new invite and try again.'
        setScreen({ phase: 'failed', message })
      } finally {
        clearTimeout(timeout)
        signal.removeEventListener('abort', closeEndpoint)
        try {
          await endpoint?.close()
        } finally {
          operation.current = undefined
        }
      }
    },
    [],
  )

  useEffect(() => {
    if (guestInvite?.guest === 'receive') {
      void start('receive', guestInvite)
    }
  }, [guestInvite, start])

  function selectFile(files: FileList | null) {
    if (!files?.length) return
    const result = attachFiles(files, { maxFiles: 1, maxFileBytes: maxBytes })
    if (result.status !== 'attached') {
      setScreen({ phase: 'failed', message: 'Choose one file up to 20 MB.' })
      return
    }
    if (localFile.current) void release(localFile.current)
    const [file] = result.attachments
    localFile.current = file
    setSelected(file)
    setChoosing(false)
    void start('send', guestInvite, file)
  }

  const busy =
    screen.phase !== 'ready' &&
    screen.phase !== 'complete' &&
    screen.phase !== 'failed'
  return (
    <main className={styles.panel}>
      <h1>Send to a device</h1>
      <input
        ref={fileInput}
        type="file"
        hidden
        onChange={(event) => {
          selectFile(event.currentTarget.files)
          event.currentTarget.value = ''
        }}
      />
      {screen.phase === 'connecting' && <p role="status">Connecting…</p>}
      {screen.phase === 'invite' && (
        <section>
          <h2>Scan with your phone</h2>
          <p>
            {screen.guest === 'send'
              ? 'Open your phone’s camera to scan, then choose a file.'
              : 'Open your phone’s camera to scan and receive the file.'}
          </p>
          <img
            className={styles.qr}
            src={screen.qr}
            alt="File transfer invite QR code"
            width={320}
            height={320}
          />
          <div className={styles.actions}>
            <button
              type="button"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(screen.url)
                  setCopied(true)
                } catch {
                  setCopied(false)
                }
              }}
            >
              {copied ? 'Invite copied' : 'Copy invite'}
            </button>
          </div>
          <label className={styles.link}>
            Invite link
            <input
              readOnly
              value={screen.url}
              onFocus={(event) => event.currentTarget.select()}
            />
          </label>
        </section>
      )}
      {screen.phase === 'waiting' && (
        <p role="status">
          {screen.sending
            ? 'Waiting for the other device to accept…'
            : 'Waiting for the file…'}
        </p>
      )}
      {videoUrl && (
        <video
          className={styles.video}
          src={videoUrl}
          controls
          autoPlay
          muted
          playsInline
          aria-label="Incoming video"
        />
      )}
      {screen.phase === 'approval' && (
        <section>
          <h2>Receive this file?</h2>
          <p className={styles.filename}>
            {screen.offer.name} ·{' '}
            {new Intl.NumberFormat(undefined, {
              style: 'unit',
              unit: 'byte',
              notation: 'compact',
            }).format(screen.offer.size)}
          </p>
          <div className={styles.actions}>
            <button type="button" onClick={() => screen.reply(false)}>
              Decline
            </button>
            <button
              className={styles.primary}
              type="button"
              onClick={() => screen.reply(true)}
            >
              Receive file
            </button>
            {canWatch(screen.offer.mimeType) && (
              <button
                className={styles.primary}
                type="button"
                onClick={() => screen.reply('watch')}
              >
                Watch video
              </button>
            )}
          </div>
        </section>
      )}
      {screen.phase === 'transfer' && (
        <label className={styles.progress}>
          Transferring file…
          <progress max={screen.total || 1} value={screen.bytes} />
        </label>
      )}
      {screen.phase === 'complete' && (
        <section aria-live="polite">
          <h2>{screen.message}</h2>
          {screen.file && (
            <button
              className={styles.primary}
              type="button"
              onClick={() => {
                if (screen.file) downloadAttachment(screen.file)
              }}
            >
              Download {screen.file.name}
            </button>
          )}
        </section>
      )}
      {screen.phase === 'failed' && <p role="alert">{screen.message}</p>}
      {busy ? (
        <button
          type="button"
          onClick={() =>
            operation.current?.abort(new Error('Transfer cancelled.'))
          }
        >
          Cancel
        </button>
      ) : (
        <section className={styles.controls}>
          {guestInvite ? (
            <>
              {guestInvite.guest === 'send' ? (
                <button
                  className={styles.primary}
                  type="button"
                  onClick={() => fileInput.current?.click()}
                >
                  Choose a file
                </button>
              ) : (
                <button
                  className={styles.primary}
                  type="button"
                  onClick={() => void start('receive', guestInvite)}
                >
                  Join transfer
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setGuestInvite(undefined)
                  setPaste('')
                  setChoosing(true)
                  setScreen({ phase: 'ready' })
                }}
              >
                Use a new invite
              </button>
            </>
          ) : (
            <div className={styles.actions}>
              <button
                className={styles.primary}
                type="button"
                onClick={() => fileInput.current?.click()}
              >
                Send a file
              </button>
              <button type="button" onClick={() => void start('receive')}>
                Receive a file
              </button>
            </div>
          )}
          {guestInvite?.guest !== 'receive' && (
            <button
              type="button"
              onClick={() => void start('send', guestInvite, undefined, true)}
            >
              Stream sample video
            </button>
          )}
          {selected &&
            ((screen.phase === 'failed' && !guestInvite) ||
              guestInvite?.guest === 'send') && (
              <button
                type="button"
                onClick={() => void start('send', guestInvite, selected)}
              >
                {guestInvite ? 'Send' : 'Retry'} {selected.name}
              </button>
            )}
          {!guestInvite &&
            (choosing ? (
              <form
                className={styles.link}
                onSubmit={(event) => {
                  event.preventDefault()
                  try {
                    setGuestInvite(readInvite(new URL(paste.trim())))
                    setPaste('')
                    setChoosing(false)
                    setScreen({ phase: 'ready' })
                  } catch {
                    setScreen({
                      phase: 'failed',
                      message: 'Paste the full invite link.',
                    })
                  }
                }}
              >
                <label>
                  Invite link
                  <input
                    value={paste}
                    onChange={(event) => setPaste(event.currentTarget.value)}
                  />
                </label>
                <button type="submit">Use invite</button>
              </form>
            ) : (
              <button type="button" onClick={() => setChoosing(true)}>
                Paste invite
              </button>
            ))}
        </section>
      )}
    </main>
  )
}
