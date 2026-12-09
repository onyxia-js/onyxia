type LinuxFile = {
  stream(): ReadableStream<Uint8Array>
  slice(start: number, end: number): Pick<LinuxFile, 'stream'>
  delete(): Promise<void>
}

const bun = () => (globalThis as { Bun?: { file?(url: URL): LinuxFile } }).Bun

export function hasLinuxFiles(): boolean {
  return typeof bun()?.file === 'function'
}

export function linuxFile(uri: string): LinuxFile {
  const runtime = bun()
  const url = new URL(uri)

  if (!runtime?.file || url.protocol !== 'file:' || url.hostname) {
    throw new Error('Expected a local Linux picker file')
  }

  return runtime.file(url)
}

export async function deleteLinuxFile(uri: string): Promise<void> {
  try {
    await linuxFile(uri).delete()
  } catch (error) {
    if (
      !(error instanceof Error && 'code' in error && error.code === 'ENOENT')
    ) {
      throw error
    }
  }
}
