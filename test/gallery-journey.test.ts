import { expect, test } from 'bun:test'
import { gallery, journey, runGallery, type GalleryDriver } from 'onyxia/gallery'
import {
  activateScenario,
  clearScenario,
  getScenarioSnapshot,
  registerScenarios,
} from 'onyxia/scenarios'

import { receipt, conflict } from '../sandbox/src/membership/outcomes.gallery'
import { explanation } from '../sandbox/src/membership/outcomes.fixtures'

function session(events: string[]): GalleryDriver {
  return {
    open({ open }) {
      events.push(open)
    },
    wait(target) {
      events.push('wait ' + Object.values(target)[0])
    },
    tap(target) {
      events.push('tap ' + Object.values(target)[0])
    },
    fill(_, key) {
      events.push('fill ' + key)
    },
    checkpoint({ id }) {
      events.push(id)
    },
    close() {
      events.push('close')
    },
  }
}

test('independent shots and batch replay agree, including after JSON discovery', async () => {
  const events: string[] = []

  await runGallery(JSON.parse(JSON.stringify(receipt)), session(events))
  expect(events).toEqual([
    '/pouches',
    'wait restriction',
    'membership.suspended',
    'tap open-appeal',
    'wait appeal-explanation',
    'membership.appeal',
    'fill explanation',
    'tap submit-appeal',
    'wait receipt',
    'membership.appeal-received',
    'close',
  ])

  const single: string[] = []

  await runGallery(receipt[2], session(single))
  expect(single).toEqual(
    events.filter((item) => item !== 'membership.suspended' && item !== 'membership.appeal'),
  )

  const partial: string[] = []

  await runGallery(receipt, session(partial), 'membership.appeal')
  expect(partial).toEqual([...events.slice(0, 6), 'close'])
  expect(JSON.stringify(receipt)).not.toContain(explanation)
})

test('refuses missing or divergent checkpoints before opening', async () => {
  const events: string[] = []

  await expect(runGallery(receipt, session(events), 'missing')).rejects.toThrow()
  await expect(runGallery([...receipt, ...conflict], session(events))).rejects.toThrow()
  await expect(runGallery([...receipt].reverse(), session(events))).rejects.toThrow()
  expect(events).toEqual([])
})

test('fill accepts named textboxes, rejects embedded data and ambiguous actions', async () => {
  const fill = { textbox: 'Explanation' }
  const start = { open: '/', command: 'prepare' }
  const [entry] = journey('member', start, { draft: { play: [{ fill, input: 'draft' }] } })

  expect(entry.title).toBe('draft')

  const events: string[] = []

  await runGallery(entry, {
    ...session(events),
    command(name) {
      events.push(name)
    },
  })

  expect(events).toEqual(['/', 'prepare', 'fill draft', 'member.draft', 'close'])
  for (const action of [
    { fill, input: 'draft', value: explanation },
    { fill: { ...fill, value: explanation }, input: 'draft' },
    { fill, input: explanation },
    { fill, input: 'draft', command: 'send' },
    { fill: { testId: ' ' }, input: 'draft' },
  ]) {
    expect(() =>
      gallery('member', { draft: { open: '/', kind: 'shot', title: 'Draft', play: [action] } }),
    ).toThrow('Invalid gallery recipe member.draft')
  }
})

test('setup, fill and checkpoint failures stop replay and release the active scenario', async () => {
  for (const failure of ['setup', 'fill', 'checkpoint', 'none']) {
    const events: string[] = []
    const catalog = registerScenarios([
      {
        id: 'membership.suspended',
        setup({ defer }) {
          defer(() => {
            events.push('disposed')
          })

          if (failure === 'setup') {
            throw Error('setup')
          }
        },
      },
    ])

    try {
      const run = runGallery(receipt, {
        ...session(events),
        open({ scenario }) {
          return activateScenario(scenario!)
        },
        fill() {
          if (failure === 'fill') {
            throw Error(explanation)
          }
        },
        checkpoint({ id }) {
          if (failure === 'checkpoint') {
            throw Error('checkpoint')
          }

          events.push(id)
        },
        close: clearScenario,
      })

      if (failure === 'none') {
        await run
      } else {
        await expect(run).rejects.toThrow(
          failure === 'fill' ? 'Gallery fill failed at membership.appeal-received' : failure,
        )

        expect(events).not.toContain('wait receipt')
      }

      expect(events.filter((e) => e === 'disposed')).toHaveLength(1)
      expect(getScenarioSnapshot().status).toBe('idle')
    } finally {
      catalog.dispose()
      await clearScenario()
    }
  }
})

test('reports replay and cleanup failures together without retaining locator details', async () => {
  const failure = await runGallery(conflict, {
    ...session([]),
    fill() {
      throw Error(explanation)
    },
    close() {
      throw Error('cleanup')
    },
  }).catch((error) => error)

  expect(failure).toBeInstanceOf(AggregateError)
  expect(failure.errors.map((error: Error) => error.message)).toEqual([
    'Gallery fill failed at membership.appeal-conflict',
    'cleanup',
  ])
})

const sheet = { testId: 'manage-sheet' }
const manage = { button: 'Manage' }
const dismissal = journey(
  'settings',
  { open: '/', ready: manage },
  {
    opened: { play: [{ tap: manage }, { wait: sheet }] },
    closed: { play: [{ tap: { button: 'Cancel' } }, { waitForAbsence: sheet }] },
    reopened: { play: [{ tap: manage }] },
  },
)

test('a visible background action and the next checkpoint wait for dismissal', async () => {
  const events: string[] = []
  const waiting = Promise.withResolvers<void>()
  const dismissed = Promise.withResolvers<void>()
  const run = runGallery(JSON.parse(JSON.stringify(dismissal)), {
    ...session(events),
    waitForAbsence(target) {
      expect(target).toEqual(sheet)
      waiting.resolve()
      return dismissed.promise
    },
  })

  await waiting.promise
  expect(events).toEqual([
    '/',
    'wait Manage',
    'tap Manage',
    'wait manage-sheet',
    'settings.opened',
    'tap Cancel',
  ])

  dismissed.resolve()
  await run
  expect(events.slice(6)).toEqual(['settings.closed', 'tap Manage', 'settings.reopened', 'close'])
})

test('absence support is required only when reached and failure stops replay', async () => {
  const events: string[] = []

  await runGallery(dismissal, session(events), 'settings.opened')
  expect(events.slice(-2)).toEqual(['settings.opened', 'close'])

  for (const timeout of [false, true]) {
    const calls: string[] = []
    const driver = session(calls)

    if (timeout) {
      driver.waitForAbsence = async () => {
        throw Error('waitForAbsence timed out')
      }
    }

    await expect(runGallery(dismissal, driver)).rejects.toThrow(
      timeout
        ? 'waitForAbsence timed out'
        : 'Missing gallery waitForAbsence handler at settings.closed',
    )

    expect(calls.slice(5)).toEqual(['tap Cancel', 'close'])
  }
})

test('absence preserves exact targets and never broadens a missing or ambiguous scope', async () => {
  for (const waitForAbsence of [
    { text: 'Saving', within: { dialog: 'Edit' } },
    { button: 'Cancel', within: { region: 'Editor' } },
    { button: 'Cancel', region: 'Editor' },
  ]) {
    const entries = journey(
      'editor',
      { open: '/' },
      {
        saved: { play: [{ waitForAbsence }, { tap: manage }] },
      },
    )

    for (const scopeCount of [0, 1, 2]) {
      const events: string[] = []
      const run = runGallery(entries, {
        ...session(events),
        waitForAbsence(target) {
          expect(target).toEqual(waitForAbsence)
          if (scopeCount !== 1) {
            throw Error('Unresolved scope')
          }
        },
      })

      if (scopeCount === 1) {
        await run
        expect(events).toEqual(['/', 'tap Manage', 'editor.saved', 'close'])
      } else {
        await expect(run).rejects.toThrow('Unresolved scope')
        expect(events).toEqual(['/', 'close'])
      }
    }
  }
})

test('unsupported or ambiguous JSON steps cannot fall through to another action', async () => {
  for (const action of [
    { unknown: sheet },
    { waitForAbsence: sheet, tap: manage },
    { waitForAbsence: { ...sheet, within: { dialog: 'Edit' } } },
    { waitForAbsence: { textbox: 'Explanation' } },
  ]) {
    const invalid = JSON.parse(JSON.stringify([{ ...dismissal[0], play: [action] }]))

    expect(() => journey('invalid', { open: '/' }, { shot: invalid[0] })).toThrow()

    const events: string[] = []

    await expect(runGallery(invalid, session(events))).rejects.toThrow('Invalid gallery step')
    expect(events).toEqual(['/', 'wait Manage', 'close'])
  }
})
