export default {
  app: { name: 'sandbox' },
  web: { defaultRenderMode: 'ssg' },
  native: {
    app: {
      scheme: 'onyxia-sandbox',
      ios: { diagnostics: true },
      android: { applicationId: 'dev.onyxia.sandbox' },
    },
  },
}
