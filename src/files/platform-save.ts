export async function nativeSaveAs(
  _name: string,
  _bytes: ArrayBuffer,
  _signal?: AbortSignal,
  _mimeType?: string,
): Promise<'saved' | 'cancelled' | 'unsupported'> {
  return 'unsupported'
}

export async function saveStagedCopy(
  _name: string,
  _uri: string,
  _signal?: AbortSignal,
  _mimeType?: string,
): Promise<'saved' | 'cancelled' | 'unsupported'> {
  return 'unsupported'
}
