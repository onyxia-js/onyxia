import { UnavailabilityError } from './error'
import type { ConversionBackend } from './backend-types'

export const backend: ConversionBackend = {
  isAvailable: async () => false,
  convert: async () => { throw new UnavailabilityError('GIF conversion') },
  release: () => {},
}
