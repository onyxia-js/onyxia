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
    tweaks: {
      title: 'Report defaults',
      play: [
        { tap: { testId: 'choice-trigger-Default format' } },
        { tap: { testId: 'choice-Default format-CSV' } },
        { wait: { button: 'Revert Default format' } },
      ],
    },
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
    logs: {
      title: 'Export history',
      play: [
        { tap: { testId: 'devtools-tab-logs' } },
        { wait: { button: '09:30:00 error: Weekly activity: Export service offline.' } },
        { wait: { button: '09:30:03 info: Exported Weekly activity as Markdown.' } },
      ],
    },
  },
)
