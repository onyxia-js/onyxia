export default {
  app: {
    name: 'sandbox',
    meta: { onyxiaFilesNamespace: 'dev.onyxia.sandbox' },
  },
  web: { defaultRenderMode: 'ssg' },
  native: {
    app: {
      scheme: 'onyxia-sandbox',
      ios: { diagnostics: true },
      android: { applicationId: 'dev.onyxia.sandbox' },
    },
  },
}
