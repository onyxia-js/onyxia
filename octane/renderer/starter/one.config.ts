import { octane } from '@onyxia-js/octane/renderer'

export default octane({
  app: { name: 'OctaneShared', scheme: 'octaneshared' },
  native: {
    app: {
      android: { applicationId: 'dev.onyxia.octaneshared' },
      ios: { bundleId: 'dev.onyxia.octaneshared' },
    },
  },
})
