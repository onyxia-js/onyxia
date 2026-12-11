import { One } from 'one'
import { type NSApplication_ModalResponse, NSSavePanel } from 'one/macos/AppKit'

import { FileManager, NSData, NSURL } from 'one/macos/Foundation'
import { checkSaveAbort } from 'onyxia/files/file-error.js'

export function nativeSaveAs(
  name: string,
  bytes: ArrayBuffer,
  signal?: AbortSignal,
): Promise<'saved' | 'cancelled'> {
  return saveToDestination(name, signal, (temporary) => {
    if (!NSData.initData(bytes).writeToAtomically(temporary, true)) {
      throw new Error('Could not write the selected destination')
    }
  })
}

export function saveStagedCopy(
  name: string,
  uri: string,
  signal?: AbortSignal,
): Promise<'saved' | 'cancelled'> {
  return saveToDestination(name, signal, (temporary) => {
    FileManager.default.copyItemAtTo(uri, temporary)
  })
}

function publishDestination(
  destination: string,
  signal: AbortSignal | undefined,
  stage: (temporary: string) => void,
) {
  const manager = FileManager.default
  const url = new URL(destination)
  const selected = destinationInfo(manager, url)
  const temporary = new URL(`.onyxia-export-${crypto.randomUUID()}`, url)

  function discardCopy() {
    if (manager.fileExistsAtPath(decodeURIComponent(temporary.pathname))) {
      manager.removeItemAt(temporary.href)
    }
  }

  try {
    stage(temporary.href)
    checkSaveAbort(signal)

    const current = destinationInfo(manager, url)

    checkSaveAbort(signal)
    if (
      current?.size !== selected?.size ||
      current?.modificationTime !== selected?.modificationTime ||
      current?.creationTime !== selected?.creationTime ||
      Boolean(current) !== Boolean(selected)
    ) {
      throw new Error('The selected macOS destination changed while saving')
    }

    if (selected) {
      manager.replaceItemAt(url.href, temporary.href)
    } else {
      manager.moveItemAtTo(temporary.href, url.href)
    }
  } catch (error) {
    try {
      discardCopy()
    } catch (cleanup) {
      throw new AggregateError(
        [error, cleanup],
        'Could not publish or discard the macOS export copy',
      )
    }

    throw error
  }

  // The destination has been committed. A cleanup failure cannot undo it.
  try {
    discardCopy()
  } catch {}
}

function destinationInfo(manager: FileManager, url: URL) {
  assertFileDestination(manager, url)

  const info = new One.FileSystem.File(url.href).info()

  return info.exists ? info : undefined
}

function assertFileDestination(manager: FileManager, url: URL) {
  if (url.protocol !== 'file:') {
    throw new Error('The save dialog returned a non-file destination')
  }

  const path = decodeURIComponent(url.pathname)
  let link: string | undefined

  try {
    link = manager.destinationOfSymbolicLink(path)
  } catch {
    // Foundation also throws for regular files and paths that do not exist.
  }

  if (link !== undefined) {
    throw new Error('The selected macOS destination is a symbolic link')
  }

  if (manager.fileExistsAtPath(path)) {
    const target = NSURL.initFileURLWithPath(path)
    const regular = target.getResourceValue('isRegularFileKey').$out.value

    if (regular !== true && regular !== 1) {
      throw new Error('The selected macOS destination is not a regular file')
    }
  }
}

async function saveToDestination(
  name: string,
  signal: AbortSignal | undefined,
  stage: (temporary: string) => void,
): Promise<'saved' | 'cancelled'> {
  checkSaveAbort(signal)

  const destination = await chooseDestination(name, signal).catch(
    (error: unknown) => {
      checkSaveAbort(signal)
      throw error
    },
  )

  checkSaveAbort(signal)

  if (destination === null) {
    return 'cancelled'
  }

  publishDestination(destination, signal, stage)
  return 'saved'
}

async function chooseDestination(
  name: string,
  signal: AbortSignal | undefined,
): Promise<string | null> {
  const panel = await NSSavePanel.init()

  checkSaveAbort(signal)
  await panel.setNameFieldStringValue(name)
  checkSaveAbort(signal)
  await panel.setCanCreateDirectories(true)
  checkSaveAbort(signal)

  const response = await presentSavePanel(panel, signal)

  checkSaveAbort(signal)

  if (response === 'cancel' || response === 0) {
    return null
  }

  if (response !== 'OK' && response !== 1) {
    throw new Error('Unexpected macOS save dialog response')
  }

  const destination = await panel.url

  if (!destination) {
    throw new Error('The save dialog returned no destination')
  }

  return destination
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
