import { journey } from 'onyxia/gallery'
import { retryExport } from '../sandbox/review'

const actions = { testId: 'devtools-tab-actions' }
const run = { button: 'Run Export report' }

export default journey(
  'inspector',
  {
    open: '/devtools-review',
    scenario: retryExport,
    ready: actions,
  },
  {
    actions: {
      title: 'Actions',
      play: [{ tap: actions }, { wait: { button: 'Configure Export report, Configure' } }],
    },
    form: {
      title: 'Report settings',
      play: [
        { tap: { button: 'Configure Export report, Configure' } },
        { fill: { textbox: 'Name' }, input: 'reportName' },
        { wait: run },
      ],
    },
    format: {
      title: 'Format menu',
      play: [
        { tap: { testId: 'choice-trigger-Format' } },
        { wait: { testId: 'choice-Format-Markdown' } },
      ],
    },
    offline: {
      title: 'Failed export',
      play: [
        { tap: { testId: 'choice-Format-Markdown' } },
        { tap: run },
        { wait: { text: 'Export service offline.' } },
      ],
    },
    recovered: {
      title: 'Successful retry',
      play: [{ tap: run }, { wait: { text: 'Succeeded' } }],
    },
  },
)
