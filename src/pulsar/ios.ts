import * as swift from './native/OnyxiaPulsar/Haptics.swift'

export function ios() {
  return Reflect.get(swift, 'PulsarHaptics') as typeof swift.PulsarHaptics
}
