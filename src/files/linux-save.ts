import { execFile } from 'node:child_process'
import { lstat } from 'node:fs/promises'
import { isAbsolute } from 'node:path'
import { promisify } from 'node:util'
import { checkSaveAbort } from 'onyxia/files/file-error.js'
import type { SaveDestination, SaveDestinationPicker } from 'onyxia/files/index.js'
import { createLinuxFileWriter } from 'onyxia/files/linux-writer.js'

const run = promisify(execFile)
const cancelledExitCode = 10
const closedExitCode = 11

export async function chooseLinuxSaveDestination(
  command: string,
  { suggestedName, signal }: Parameters<SaveDestinationPicker>[0],
): Promise<SaveDestination | 'cancelled' | 'unsupported'> {
  checkSaveAbort(signal)

  let path: string

  try {
    const { stdout } = await run(
      command,
      [
        '--file-selection',
        '--save',
        '--confirm-overwrite',
        `--filename=${suggestedName}`,
      ],
      {
        signal,
        env: {
          ...process.env,
          ZENITY_OK: '0',
          ZENITY_CANCEL: String(cancelledExitCode),
          ZENITY_ERROR: '255',
          ZENITY_ESC: String(closedExitCode),
        },
      },
    )

    path = stdout.endsWith('\n') ? stdout.slice(0, -1) : stdout
  } catch (error) {
    checkSaveAbort(signal)

    // Give dismissal its own status because GTK can exit 1 at startup.
    if (
      error instanceof Error &&
      'code' in error &&
      (error.code === cancelledExitCode ||
        (error.code === closedExitCode &&
          'stderr' in error &&
          typeof error.stderr === 'string' &&
          !error.stderr.trim()))
    ) {
      return 'cancelled'
    }

    throw error
  }

  checkSaveAbort(signal)

  if (!isAbsolute(path) || path.includes('\0')) {
    throw new Error('The Linux save dialog did not return a local file path')
  }

  const selected = await destinationInfo(path)

  checkSaveAbort(signal)
  return {
    createWritable: () =>
      createLinuxFileWriter(path, {
        createOnly: !selected,
        mode: selected ? Number(selected.mode & 0o777n) : undefined,
        async beforeCommit() {
          checkSaveAbort(signal)

          const current = await destinationInfo(path)

          checkSaveAbort(signal)

          if (
            current?.dev !== selected?.dev ||
            current?.ino !== selected?.ino ||
            current?.size !== selected?.size ||
            current?.mtimeNs !== selected?.mtimeNs ||
            current?.ctimeNs !== selected?.ctimeNs
          ) {
            throw new Error(
              'The selected Linux destination changed while saving',
            )
          }
        },
      }),
  }
}

async function destinationInfo(path: string) {
  try {
    const info = await lstat(path, { bigint: true })

    if (!info.isFile()) {
      throw new Error('The selected Linux destination is not a regular file')
    }

    return info
  } catch (error) {
    if (error instanceof Error && 'code' in error && error.code === 'ENOENT') {
      return
    }

    throw error
  }
}
