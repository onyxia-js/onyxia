import type { TransferEndpoint } from './iroh-endpoint'
import { relayURLs } from './iroh-relays'
import { useCallback } from 'react'

export function useIrohEndpoint() {
  const bind = useCallback(
    async (
      alpns: string[],
      signal?: AbortSignal,
    ): Promise<TransferEndpoint> => {
      const binding = await import('@daviroo/iroh-web')
      await (
        binding as typeof binding & { initializeIroh(): Promise<void> }
      ).initializeIroh()
      signal?.throwIfAborted()
      const endpoint = await binding.Endpoint.bindLookupOnly({ alpns, relayUrls: relayURLs() })
      return {
        async inviteTicket() {
          await endpoint.online()
          return endpoint.addr.toTicket()
        },
        accept: () => endpoint.accept(),
        connect: (ticket, protocol) => endpoint.connect(ticket, protocol),
        close: () => endpoint.close(),
      }
    },
    [],
  )

  return { bind, transport: null }
}
