import { type NSApplication_ModalResponse, NSSavePanel } from 'one/macos/AppKit'

import { FileManager, NSData } from 'one/macos/Foundation'
import { checkSaveAbort } from './file-error.ts'

export function nativeSaveAs(
  name: string,
  bytes: ArrayBuffer,
  signal?: AbortSignal,
): Promise<'saved' | 'cancelled'> {
  return saveToDestination(name, signal, (destination) => {
    if (!NSData.initData(bytes).writeToAtomically(destination, true)) {
      throw new Error('Could not write the selected destination')
    }
  })
}

export function saveStagedCopy(
  name: string,
  uri: string,
  signal?: AbortSignal,
): Promise<'saved' | 'cancelled'> {
  return saveToDestination(name, signal, (destination) => {
    const manager = FileManager.default
    const url = new URL(destination)

    if (url.protocol !== 'file:') {
      throw new Error('The save dialog returned a non-file destination')
    }

    const target = manager.fileExistsAtPathIsDirectory(
      decodeURIComponent(url.pathname),
    )

    if (target.$ret && target.$out.isDirectory) {
      throw new Error('The selected destination is a directory')
    }

    const temporary = new URL(`.onyxia-export-${crypto.randomUUID()}`, url)

    try {
      manager.copyItemAtTo(uri, temporary.href)
      if (target.$ret) {
        manager.replaceItemAt(url.href, temporary.href)
      } else {
        manager.moveItemAtTo(temporary.href, url.href)
      }
    } finally {
      if (manager.fileExistsAtPath(decodeURIComponent(temporary.pathname))) {
        // The copy may have been consumed by the replacement.
        try {
          manager.removeItemAt(temporary.href)
        } catch {}
      }
    }
  })
}

async function saveToDestination(
  name: string,
  signal: AbortSignal | undefined,
  write: (destination: string) => void,
): Promise<'saved' | 'cancelled'> {
  checkSaveAbort(signal)

  const panel = await NSSavePanel.init()

  await panel.setNameFieldStringValue(name)
  await panel.setCanCreateDirectories(true)

  checkSaveAbort(signal)

  const response = await presentSavePanel(panel, signal).catch(
    (error: unknown) => {
      checkSaveAbort(signal)
      throw error
    },
  )

  checkSaveAbort(signal)
  if (response === 'cancel' || response === 0) {
    return 'cancelled'
  }

  if (response !== 'OK' && response !== 1) {
    throw new Error('Unexpected macOS save dialog response')
  }

  const destination = await panel.url

  if (!destination) {
    throw new Error('The save dialog returned no destination')
  }

  checkSaveAbort(signal)
  write(destination)
  return 'saved'
}

async function presentSavePanel(panel: NSSavePanel, signal?: AbortSignal) {
  const response = Promise.withResolvers<NSApplication_ModalResponse>()
  let finished = false
  const presented = panel.begin((value) => {
    finished = true
    response.resolve(value)
  })

  function cancel() {
    void presented
      .then(async () => {
        if (!finished) {
          await panel.cancel()
        }
      })
      .catch(() => {
        // Keep waiting for the dialog if the platform refuses dismissal.
      })
  }

  signal?.addEventListener('abort', cancel, { once: true })
  if (signal?.aborted) {
    cancel()
  }

  try {
    await presented
    return await response.promise
  } finally {
    signal?.removeEventListener('abort', cancel)
  }
}
