import { octane } from '@onyxia-js/octane/renderer'

export default octane({
  app: { name: 'OctaneShared', scheme: 'octaneshared' },
  native: {
    app: {
      imagePicker: { camera: 'Capture a photo or video when you choose Camera.' },
      audio: { microphone: 'Record sound when you start recording.' },
      android: { applicationId: 'dev.onyxia.octaneshared' },
      ios: { bundleId: 'dev.onyxia.octaneshared' },
    },
  },
})
