import { devtoolsPlugin } from 'onyxia/devtools'


export default {
  bun: { plugins: [devtoolsPlugin({ modules: ['onyxia/devtools/workspace', 'onyxia/devtools/styles'] })] },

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
