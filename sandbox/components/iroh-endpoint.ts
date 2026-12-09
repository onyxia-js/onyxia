import type { TransferConnection } from 'onyxia/iroh'

export interface TransferEndpoint {
  inviteTicket(): Promise<string>
  accept(): Promise<TransferConnection | undefined>
  connect(ticket: string, protocol: string): Promise<TransferConnection>
  close(): Promise<void>
  watchVideo?(
    source: ReadableStream<Uint8Array>,
    signal: AbortSignal,
  ): Promise<void>
  stopVideo?(): void
}

export { useIrohEndpoint } from './use-iroh-desktop'
