import { One } from 'one'
import { NSURL } from 'one/macos/Foundation'

export async function localFileInfo(
  url: URL,
  _linux: boolean,
): Promise<{ exists: boolean; size?: number }> {
  let info = await One.FileSystem.getInfo(url.href)

  if (!info.exists || info.isDirectory) {
    return { exists: false }
  }

  const target = NSURL.initFileURLWithPath(decodeURIComponent(url.pathname))
  const resolved = target.resolvingSymlinksInPath
  const regular = (resolved ? NSURL.initString(resolved) : target)?.getResourceValue(
    'isRegularFileKey',
  ).$out.value

  if (regular !== true && regular !== 1) {
    return { exists: false }
  }

  if (resolved && resolved !== url.href) {
    info = await One.FileSystem.getInfo(resolved)
  }

  return { exists: info.exists && !info.isDirectory, size: info.size }
}
