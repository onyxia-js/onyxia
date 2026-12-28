import { One } from 'one'
import { chooseLinuxSaveDestination } from './linux-operations'
import { nativeSaveAs, saveStagedCopy } from './platform-save'
import {
  abortError,
  checkSaveAbort,
  checkAbort,
  fileError,
  fileErrorShape,
} from 'onyxia/files/file-error.js'

import {
  destinationOperation,
  discardFailedOutput,
  openFileOutput,
  openNativeOutput,
} from 'onyxia/files/file-output.js'

import type {
  SaveDestination,
  SaveDestinationPicker,
  SaveResult,
  SaveWriter,
} from 'onyxia/files/index.js'

import { mimePattern } from 'onyxia/files/selection-limits.js'

type SaveRequest = Parameters<SaveDestinationPicker>[0]
// Chunk producers open the destination lazily and own closing or discarding the writer.
type SaveSource = Uint8Array<ArrayBuffer> | ((open: () => Promise<SaveWriter>) => Promise<number>)
type SaveAdapter = (request: SaveRequest, source: SaveSource) => Promise<SaveResult>

export function usesSharedNativeFileDialogs() {
  return One.platform === 'macos' || One.platform === 'ios' || One.platform === 'android'
}

// Resolve on each call because a browser picker or Linux desktop session can change.
export function resolveSaveAdapter(
  override?: SaveDestinationPicker,
  extension?: string,
): SaveAdapter | undefined {
  if (override) {
    return pickerAdapter(override)
  }

  if (usesSharedNativeFileDialogs()) {
    return saveNatively
  }

  switch (One.platform) {
    case 'linux':
      return pickerAdapter(linuxPicker())
    case 'web':
      return pickerAdapter(browserPicker(extension))
  }
}

async function saveNatively(
  { suggestedName, signal, mimeType }: SaveRequest,
  source: SaveSource,
): Promise<SaveResult> {
  if (typeof source !== 'function') {
    return destinationOperation(() => nativeSaveAs(suggestedName, source.buffer, signal, mimeType))
  }

  const { withStagedFile } = await import('onyxia/files/staged-file.js')

  return withStagedFile(suggestedName, signal, async (file) => {
    await source(() => openFileOutput(() => openNativeOutput(file), { signal }))
    checkAbort(signal)

    return destinationOperation(() => saveStagedCopy(suggestedName, file.uri, signal, mimeType))
  })
}

function pickerAdapter(picker?: SaveDestinationPicker): SaveAdapter | undefined {
  if (!picker) {
    return
  }

  return async (request, source) => {
    const destination = await chooseSaveDestination(picker, request)

    if (typeof destination === 'string') {
      return destination
    }

    const { signal } = request
    const open = () => openFileOutput(() => destination.createWritable(), { signal })

    if (typeof source === 'function') {
      await source(open)
      return 'saved'
    }

    checkSaveAbort(signal)

    const output = await open()

    try {
      checkSaveAbort(signal)
      await output.write(source)
      checkSaveAbort(signal)
      await output.close()
    } catch (error) {
      return discardFailedOutput(output, error)
    }

    return 'saved'
  }
}

async function chooseSaveDestination(picker: SaveDestinationPicker, options: SaveRequest) {
  const { signal } = options

  try {
    const destination = await picker.call(globalThis, options)

    checkSaveAbort(signal)
    return destination
  } catch (error) {
    checkSaveAbort(signal)
    if (abortError.allows(error)) {
      return 'cancelled' as const
    }

    if (fileErrorShape.allows(error)) {
      throw error
    }

    throw fileError('E_ONYXIA_FILE_SAVE_FAILED', 'Could not choose a save destination', {
      cause: error,
    })
  }
}

function linuxPicker(): SaveDestinationPicker | undefined {
  if (!process.env.DISPLAY && !process.env.WAYLAND_DISPLAY) {
    return
  }

  const { Bun } = globalThis as {
    Bun?: { which?(name: string, options: { PATH: string }): string | null }
  }

  const command = Bun?.which?.('zenity', { PATH: process.env.PATH ?? '' })

  if (command) {
    return (options) => chooseLinuxSaveDestination(command, options)
  }
}

function browserPicker(extensionHint?: string): SaveDestinationPicker | undefined {
  if (typeof globalThis.document === 'undefined') {
    return
  }

  const picker = (
    globalThis as {
      showSaveFilePicker?: (options: {
        suggestedName: string
        types?: { accept: Record<string, string[]> }[]
      }) => Promise<SaveDestination>
    }
  ).showSaveFilePicker

  if (typeof picker === 'function') {
    return ({ suggestedName, mimeType }) => {
      const type = mimeType?.split(';', 1)[0]?.trim().toLowerCase()
      const extension = extensionHint ?? /[^.](\.[a-z0-9+]{1,15})$/i.exec(suggestedName)?.[1]

      const types =
        type &&
        mimePattern.test(type) &&
        extension &&
        /^\.[a-z0-9+.]{0,14}[a-z0-9+]$/i.test(extension)
          ? [{ accept: { [type]: [extension] } }]
          : undefined

      return picker.call(globalThis, { suggestedName, types })
    }
  }
}
