import { One } from 'one'
import { PulsarAndroid } from './native/android/PulsarAndroid.kt'

const systemPresets = {
  SystemSelection: () => One.Haptics.selection(),
  SystemImpactLight: () => One.Haptics.impact('light'),
  SystemImpactMedium: () => One.Haptics.impact('medium'),
  SystemImpactHeavy: () => One.Haptics.impact('heavy'),
  SystemNotificationSuccess: () => One.Haptics.notification('success'),
  SystemNotificationWarning: () => One.Haptics.notification('warning'),
  SystemNotificationError: () => One.Haptics.notification('error'),
}

export const backend = {
  isSupported: PulsarAndroid.isSupported,
  playPattern: PulsarAndroid.playPattern,
  setRealtime: PulsarAndroid.setRealtime,
  stop: PulsarAndroid.stop,
  async play(name: keyof typeof systemPresets) {
    if (!(await PulsarAndroid.isSupported())) {
      return false
    }

    // Pulsar's preset factory requires an Activity. One supplies application context.
    systemPresets[name]()
    return true
  },
}
