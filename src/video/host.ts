import { One } from 'one'
import * as android from 'onyxia/video/android-host.js'
import * as apple from 'onyxia/video/apple-host.js'
import * as unavailable from 'onyxia/video/unavailable-host.js'
import * as web from 'onyxia/video/web-host.js'

// One's platform suffix lookup does not select emitted npm .js siblings.
export function getHost() {
  switch (One.platform) {
    case 'web':
      return web
    case 'macos':
    case 'ios':
      return apple
    case 'android':
      return android
    case 'linux':
      return Reflect.get(globalThis, 'peachLinuxVideoAvailable') === true
        ? web
        : unavailable
    case 'windows':
      return Reflect.get(globalThis, 'peachWindowsVideoAvailable') === true
        ? web
        : unavailable
    default:
      return unavailable
  }
}
