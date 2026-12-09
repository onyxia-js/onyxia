const storedIdPattern = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/

export function storedFileId(stored: {
  readonly id?: string
  readonly uri: string
}): string | undefined {
  const uriId =
    typeof stored?.uri === 'string' ? (stored.uri.split('/').at(-1) ?? '') : ''

  if (
    !storedIdPattern.test(uriId) ||
    (stored.id !== undefined && stored.id !== uriId)
  ) {
    return
  }

  return uriId
}

export function matchesStoredLocation(
  stored: { readonly id?: string; readonly uri: string },
  currentUri: string,
): boolean {
  if (stored.uri === currentUri) {
    return true
  }

  if (
    !stored.uri.startsWith('file:///') ||
    !currentUri.startsWith('file:///')
  ) {
    return false
  }

  try {
    const previous = new URL(stored.uri)
    const current = new URL(currentUri)

    // The URI also contains the ID in older records without an explicit ID.
    // Retain the documents-directory name, Onyxia subdirectory and file ID.
    // Only the prefix leading to the app's documents directory may change.
    return (
      !previous.search &&
      !previous.hash &&
      previous.pathname.split('/').slice(-3).join('/') ===
        current.pathname.split('/').slice(-3).join('/')
    )
  } catch {
    return false
  }
}
