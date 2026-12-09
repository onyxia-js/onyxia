import { One } from 'one'
import { Camera } from 'one/ui'
import {
  type TransferEndpoint,
  useIrohEndpoint,
} from '../components/iroh-endpoint'
import { type Attachment, release } from 'onyxia/files'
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
  createQr,
  QrCode,
  initialInvite,
  inviteURL,
  sampleAttachment,
  saveAttachment,
  saveLabel,
  scanByCamera,
  transferAvailable,
  useFilePicker,
  VideoSurface,
  watchVideo,
} from '../components/iroh-host'
import { type InviteQr, sampleVideoType } from '../components/iroh-format'
import styles from './iroh-transfer.module.css'

const maxBytes = 20 * 1024 * 1024
const invitationTime = 5 * 60_000

type Direction = 'send' | 'receive'
type Invite = { ticket: string; secret: string; guest: Direction }
type Screen =
  | { phase: 'ready' }
  | { phase: 'connecting' }
  | { phase: 'invite'; url: string; qr: InviteQr; guest: Direction }
  | { phase: 'waiting'; sending: boolean }
  | {
      phase: 'approval'
      offer: FileOffer
      watchable: boolean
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
  const { bind, transport } = useIrohEndpoint()
  const [screen, setScreen] = useState<Screen>({ phase: 'ready' })
  const [videoUrl, setVideoUrl] = useState<string>()
  const [guestInvite, setGuestInvite] = useState<Invite>()
  const [selected, setSelected] = useState<Attachment>()
  const [choosing, setChoosing] = useState(false)
  const [paste, setPaste] = useState('')
  const [copied, setCopied] = useState(false)
  const [scanning, setScanning] = useState(false)
  const [notice, setNotice] = useState('')
  const scanned = useRef(false)
  const localFile = useRef<Attachment>(undefined)
  const playback = useRef<{ stop?: () => void }>({})
  const clearPlayback = useCallback(() => {
    playback.current.stop?.()
    playback.current.stop = undefined
    setVideoUrl(undefined)
  }, [])
  const receivedFile = useRef<Attachment>(undefined)
  const operation = useRef<AbortController>(undefined)

  useEffect(() => {
    const initial = initialInvite()
    if (initial) {
      try {
        setGuestInvite(readInvite(new URL(initial)))
      } catch (error) {
        setScreen({ phase: 'failed', message: (error as Error).message })
      }
    }
    return () => {
      operation.current?.abort()
      playback.current.stop?.()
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
      if (!transferAvailable()) {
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
      clearPlayback()
      const controller = new AbortController()
      const { signal } = controller
      operation.current = controller
      setCopied(false)
      setNotice('')
      setScreen({ phase: 'connecting' })

      let endpoint: TransferEndpoint | undefined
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
          const result = await sampleAttachment(signal, maxBytes)
          if (result.status !== 'attached')
            throw new Error('The sample video could not be opened.')
          if (signal.aborted) {
            await release(result.attachment)
            signal.throwIfAborted()
          }
          if (localFile.current) void release(localFile.current)
          attachment = result.attachment
          localFile.current = attachment
          setSelected(attachment)
        }
        endpoint = await bind(invite ? [] : [transferAlpn], signal)
        signal.throwIfAborted()
        const secret = invite?.secret ?? createTransferSecret()
        if (!invite) {
          const ticket = await endpoint.inviteTicket()
          signal.throwIfAborted()
          const guest = direction === 'send' ? 'receive' : 'send'
          const url = inviteURL(
            new URLSearchParams({
              peer: ticket,
              invite: secret,
              guest,
            }),
          )
          const qr = await createQr(url)
          signal.throwIfAborted()
          setScreen({ phase: 'invite', url, qr, guest })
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
                      watchable:
                        canWatch(offer.mimeType) ||
                        (offer.mimeType === sampleVideoType &&
                          !!endpoint?.watchVideo),
                      reply(accepted) {
                        setScreen({ phase: 'waiting', sending: false })
                        reply(
                          accepted === 'watch'
                            ? {
                                consume: (source) => {
                                  if (endpoint?.watchVideo) {
                                    playback.current.stop = endpoint.stopVideo
                                    return endpoint.watchVideo(source, signal)
                                  }
                                  return watchVideo(
                                    source,
                                    offer.size,
                                    signal,
                                    (url, dispose) => {
                                      playback.current.stop = dispose
                                      setVideoUrl(url)
                                    },
                                  )
                                },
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
        clearPlayback()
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
    [bind, clearPlayback],
  )

  useEffect(() => {
    if (guestInvite?.guest === 'receive') {
      void start('receive', guestInvite)
    }
  }, [guestInvite, start])

  function selectFile(file: Attachment) {
    if (localFile.current) void release(localFile.current)
    localFile.current = file
    setSelected(file)
    setChoosing(false)
    void start('send', guestInvite, file)
  }

  function useInvite(value: string) {
    try {
      setGuestInvite(readInvite(new URL(value.trim())))
      setPaste('')
      setChoosing(false)
      setScreen({ phase: 'ready' })
    } catch {
      setScreen({ phase: 'failed', message: 'Use the full invite link.' })
    }
  }

  const { openPicker, picker } = useFilePicker(
    maxBytes,
    selectFile,
    (message) => setScreen({ phase: 'failed', message }),
  )

  const busy =
    screen.phase !== 'ready' &&
    screen.phase !== 'complete' &&
    screen.phase !== 'failed'
  return (
    <main className={styles.panel}>
      <h1>Send to a device</h1>
      {picker}
      {screen.phase === 'connecting' && <p role="status">Connecting…</p>}
      {screen.phase === 'invite' && (
        <section>
          <h2>Scan with your phone</h2>
          <p>
            {One.platform === 'web'
              ? 'Scan with your camera or open File Transfer and choose Scan invite.'
              : 'Open File Transfer on the other device and choose Scan invite or Paste invite.'}
          </p>
          <QrCode className={styles.qr} code={screen.qr} />
          <div className={styles.actions}>
            <button
              type="button"
              onClick={async () => {
                try {
                  await One.Clipboard.setString(screen.url)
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
            <input readOnly value={screen.url} />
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
      {transport}
      {videoUrl && <VideoSurface url={videoUrl} className={styles.video} />}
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
            {screen.watchable && (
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
              onClick={async () => {
                if (!screen.file) return
                try {
                  const message = await saveAttachment(screen.file, maxBytes)
                  setNotice(message ?? '')
                } catch (error) {
                  setNotice(
                    error instanceof Error
                      ? error.message
                      : 'The file could not be saved.',
                  )
                }
              }}
            >
              {saveLabel} {screen.file.name}
            </button>
          )}
        </section>
      )}
      {notice && <p role="status">{notice}</p>}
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
                  onClick={() => void openPicker()}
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
                onClick={() => void openPicker()}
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
            scanByCamera &&
            (scanning ? (
              <section>
                <Camera
                  style={{ height: 280, width: '100%' }}
                  active
                  codeTypes={['qr']}
                  onCodeScanned={({ data }) => {
                    if (scanned.current) return
                    scanned.current = true
                    setScanning(false)
                    useInvite(data)
                  }}
                />
                <button type="button" onClick={() => setScanning(false)}>
                  Cancel scan
                </button>
              </section>
            ) : (
              <button
                type="button"
                onClick={async () => {
                  try {
                    const permission =
                      await One.ImagePicker.requestCameraPermissions()
                    if (!permission.granted) {
                      setNotice('Allow camera access or paste the invite.')
                      return
                    }
                    setNotice('')
                    scanned.current = false
                    setScanning(true)
                  } catch {
                    setNotice(
                      'The camera could not open. Paste the invite instead.',
                    )
                  }
                }}
              >
                Scan invite
              </button>
            ))}
          {!guestInvite &&
            (choosing ? (
              <form
                className={styles.link}
                onSubmit={(event) => {
                  event.preventDefault()
                  useInvite(paste)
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
                {One.platform !== 'web' && (
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        useInvite(await One.Clipboard.getString())
                      } catch {
                        setNotice('Copy the invite or enter it in the field.')
                      }
                    }}
                  >
                    Paste from clipboard
                  </button>
                )}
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
