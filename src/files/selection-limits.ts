import { fileError } from 'onyxia/files/file-error.js'
import type { Attachment, PickRejection, SelectionLimits } from 'onyxia/files/index.js'

export function resolvePickerLimits(
  options: SelectionLimits & { multiple?: boolean },
) {
  const limits = resolveSelectionLimits(options)

  if (!options.multiple) {
    limits.maxFiles = 1
  }

  return limits
}

export function resolveSelectionLimits({
  maxFiles,
  maxFileBytes,
  maxTotalBytes,
  allowedMimeTypes,
  allowedExtensions,
}: SelectionLimits) {
  if (
    maxFiles !== undefined &&
    (!Number.isSafeInteger(maxFiles) || maxFiles < 1)
  ) {
    throw fileError('E_ONYXIA_FILE_INVALID_LIMIT', 'Invalid maxFiles')
  }

  validateByteLimit(maxFileBytes, 'maxFileBytes')
  validateByteLimit(maxTotalBytes, 'maxTotalBytes')

  const mimeTypes = allowedMimeTypes?.map((pattern) =>
    pattern.trim().toLowerCase(),
  )

  if (
    mimeTypes &&
    (mimeTypes.length === 0 ||
      mimeTypes.some(
        (pattern) => pattern !== '*/*' && !mimePattern.test(pattern),
      ))
  ) {
    throw fileError(
      'E_ONYXIA_FILE_INVALID_MIME_TYPE',
      'Expected at least one valid allowedMimeTypes pattern',
    )
  }

  const extensions = allowedExtensions?.map((extension) =>
    extension.trim().toLowerCase().replace(/^\./, ''),
  )

  if (
    extensions &&
    (extensions.length === 0 ||
      extensions.some((extension) => !extensionPattern.test(extension)))
  ) {
    throw fileError(
      'E_ONYXIA_FILE_INVALID_EXTENSION',
      'Expected at least one valid allowedExtensions suffix',
    )
  }

  return {
    maxFiles,
    maxFileBytes,
    maxTotalBytes,
    allowedMimeTypes: mimeTypes?.includes('*/*') ? undefined : mimeTypes,
    allowedExtensions: extensions,
  }
}

export const mimePattern =
  /^[a-z0-9!#$%&'+.^_`|~-]+\/(?:[a-z0-9!#$%&'+.^_`|~-]+|\*)$/

const extensionPattern = /^[a-z0-9][a-z0-9_+-]*(?:\.[a-z0-9][a-z0-9_+-]*)*$/

export function validateByteLimit(value: number | undefined, name: string) {
  if (value !== undefined && (!Number.isSafeInteger(value) || value < 0)) {
    throw fileError('E_ONYXIA_FILE_INVALID_LIMIT', `Invalid ${name}`)
  }
}

export function rejectSelection(
  attachments: readonly Pick<Attachment, 'name' | 'size' | 'mimeType'>[],
  {
    maxFiles,
    maxFileBytes,
    maxTotalBytes,
    allowedMimeTypes,
    allowedExtensions,
  }: SelectionLimits,
): PickRejection | undefined {
  if (maxFiles !== undefined && attachments.length > maxFiles) {
    return 'too-many-files'
  }

  const checkSize = maxFileBytes !== undefined || maxTotalBytes !== undefined
  let remaining = maxTotalBytes ?? Infinity

  for (const { name, size, mimeType } of attachments) {
    if (checkSize) {
      if (size === undefined || !Number.isSafeInteger(size) || size < 0) {
        return 'unknown-size'
      }

      if (maxFileBytes !== undefined && size > maxFileBytes) {
        return 'file-too-large'
      }

      if (size > remaining) {
        return 'total-too-large'
      }

      remaining -= size
    }

    if (allowedMimeTypes) {
      const reported = mimeType?.split(';', 1)[0].trim().toLowerCase()

      if (!reported || !mimePattern.test(reported) || reported.endsWith('/*')) {
        return 'unknown-mime-type'
      }

      const family = reported.slice(0, reported.indexOf('/'))

      if (
        !allowedMimeTypes.includes(reported) &&
        !allowedMimeTypes.includes(`${family}/*`)
      ) {
        return 'mime-type-not-allowed'
      }
    }

    if (allowedExtensions) {
      const normalized = name.toLowerCase()

      if (
        !allowedExtensions.some(
          (extension) =>
            normalized.length > extension.length + 1 &&
            normalized.endsWith(`.${extension}`),
        )
      ) {
        return 'extension-not-allowed'
      }
    }
  }
}
