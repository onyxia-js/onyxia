import { journey, type GalleryStep } from 'onyxia/gallery'
import { suspended } from './outcomes.fixtures'

const start = {
  open: suspended(false).path,
  scenario: 'membership.suspended',
  ready: { testId: 'restriction' },
}
const form = [
  { tap: { testId: 'open-appeal' } },
  { wait: { testId: 'appeal-explanation' } },
] satisfies GalleryStep[]
const submit = [
  { fill: { testId: 'appeal-explanation' }, input: 'explanation' },
  { tap: { testId: 'submit-appeal' } },
] satisfies GalleryStep[]

export const receipt = journey('membership', start, {
  suspended: { title: 'Membership — suspended' },
  appeal: { title: 'Appeal form', play: form },
  'appeal-received': {
    title: 'Appeal received',
    play: [...submit, { wait: { testId: 'receipt' } }],
  },
})
export const conflict = journey('membership', { ...start, scenario: 'membership.conflict' }, {
  'appeal-conflict': {
    title: 'Draft preserved',
    play: [...form, ...submit, { wait: { testId: 'conflict' } }],
  },
})
export default [...receipt, ...conflict]
