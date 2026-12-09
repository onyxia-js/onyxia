import { One } from 'one'
import * as android from './android-host.tsx'
import * as unavailable from './unavailable-host.tsx'
import * as web from './web-host.tsx'

// Keep the iOS namespace out of other One targets' native link sets.
const ios =
  process.env.ONE_PLATFORM === 'ios' ||
  (process.env.ONE_PLATFORM === undefined && One.platform === 'ios')
    ? (require('./ios-host.js') as typeof import('./ios-host.tsx'))
    : unavailable

// One's platform suffix lookup does not select emitted npm .js siblings.
export function getHost() {
  switch (One.platform) {
    case 'web':
      return web
    case 'ios':
      return ios
    case 'android':
      return android
    default:
      return unavailable
  }
}
