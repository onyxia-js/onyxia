import { One } from 'one'

export async function localFileInfo(
  url: URL,
  _linux: boolean,
): Promise<{ exists: boolean; size?: number }> {
  const info = await One.FileSystem.getInfo(url.href)

  return { exists: info.exists && !info.isDirectory, size: info.size }
}
