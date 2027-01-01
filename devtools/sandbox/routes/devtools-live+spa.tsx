import type {
  Command,
  Inspection,
  LogRecord,
  Outcome,
  Snapshot,
} from '@onyxia-js/devtools/protocol'

import { WorkspaceTabs } from '@onyxia-js/devtools/ui'
import { useParams } from 'one'
import { useState } from 'react'
import { WorkspaceInputs } from '../components/WorkspaceInputs'
import styles from './live.module.css'
import { BrowserPick } from '../components/BrowserPick'

const action = {
  input: undefined,
  execution: undefined,
  result: undefined,
  availability: { ready: true },
} as const

const createProfiles: Snapshot['actions'][number] = {
  ...action,
  id: 'profiles.create',
  title: 'Create profiles',
  description: 'Create sample profiles for a team directory.',
  input: {
    fields: {
      Count: { type: 'integer', minimum: 1, maximum: 10, default: 2 },
      Profile: { type: 'object', fields: { name: { type: 'string', minLength: 1 } } },
      Active: { type: 'boolean', default: false },
      Choice: {
        type: 'string',
        description: 'Team role',
        enum: ['Member', 'Admin'],
        default: 'Member',
      },
      Tags: { type: 'array', items: { type: 'string' }, default: [] },
    },
  },
}

const metadata: Snapshot['actions'][number] = {
  ...action,
  id: 'profiles.metadata',
  title: 'Set metadata',
  input: {
    fields: {
      Properties: { type: 'object' },
      Audience: {
        type: 'string',
        enum: [
          'Team',
          'Public',
          'Everyone with access to the shared workspace except external collaborators',
          'Everyone with access to the shared workspace including external collaborators',
        ],
      },
    },
  },
}

const axis = { min: -10, max: 10, step: 1 }
const snapshot: Snapshot = {
  actions: [
    { ...action, id: 'refresh', title: 'Refresh' },
    { ...action, id: 'save', title: 'Save', input: { fields: { title: { type: 'string' } } } },
    {
      ...action,
      id: 'publish',
      title: 'Publish',
      availability: { ready: false, reason: 'Sign in first' },
    },
  ],
  tweaks: [
    {
      id: 'step',
      name: 'Step',
      group: 'Counter',
      value: 2,
      override: null,
      input: { type: 'number', min: 1, max: 5 },
    },
    {
      id: 'opacity',
      name: 'Opacity',
      group: 'Appearance',
      value: 0.2,
      override: null,
      input: { type: 'number', min: 0, max: 0.3, step: 0.1 },
    },
    { id: 'title', name: 'Title', value: 'Score', override: null, input: { type: 'string' } },
    { id: 'bold', name: 'Bold', value: false, override: null, input: { type: 'boolean' } },
    {
      id: 'size',
      name: 'Size',
      value: 1,
      override: null,
      input: { type: 'select', options: [1, 2, 'auto'] },
    },
    { id: 'accent', name: 'Accent', value: '#2563eb', override: null, input: { type: 'color' } },
    {
      id: 'offset',
      name: 'Offset',
      value: { x: 0, y: 0 },
      override: null,
      input: { type: 'xy', xAxis: axis, yAxis: axis },
    },
    {
      id: 'curve',
      name: 'Curve',
      value: [0.25, 0.1, 0.25, 1],
      override: null,
      input: { type: 'easing' },
    },
    {
      id: 'bounce',
      name: 'Bounce',
      value: { stiffness: 170, damping: 18 },
      override: null,
      input: { type: 'spring' },
    },
  ],
  styles: [
    { location: 'Counter.tsx:4', className: 'score', source: 'css({ padding: "4" })' },
    {
      location: 'Header.tsx:2',
      className: 'banner d_flex items_center justify_space-between gap_3 px_4 py_2',
      source: 'css({ display: "flex" })',
    },
  ],
}

// Flip the input contract without temporarily unregistering the command.
const expandedActions: Snapshot['actions'] = [
  ...snapshot.actions.map((item) =>
    item.id === 'save'
      ? {
          ...item,
          input: {
            fields: {
              title: { type: 'string' as const },
              revision: { type: 'integer' as const, minimum: 1, default: 1 },
            },
          },
        }
      : item,
  ),
  createProfiles,
  metadata,
  { ...action, id: 'profiles.refresh', group: 'Profiles', title: 'Refresh' },
  { ...action, id: 'cache.clear', group: 'Cache', title: 'Clear' },
  { ...action, id: 'history.clear', group: 'Cache', title: 'Clear' },
  {
    ...action,
    id: 'profiles.rebuild',
    title: 'RebuildDevelopmentWorkspaceSearchIndexForAllConnectedProjects',
    group: 'WorkspaceDevelopmentAutomationAndSearchIndexMaintenance',
    input: { fields: { Force: { type: 'boolean' } } },
  },
  {
    ...action,
    id: 'profiles.format',
    title: 'Format names',
    input: {
      fields: {
        Format: {
          type: 'object',
          default: { prefix: '', suffixes: [''], size: 0, style: 'Short' },
          fields: {
            prefix: { type: 'string' },
            size: { type: 'integer' },
            style: { type: 'string', enum: ['Short', 'Full'] },
            suffixes: { type: 'array', items: { type: 'string' } },
          },
        },
      },
    },
  },
  {
    ...action,
    id: 'profiles.invite',
    title: 'Invite profiles',
    input: {
      fields: {
        People: {
          type: 'array',
          maxItems: 2,
          items: {
            type: 'object',
            fields: { profile: { type: 'object', fields: { name: { type: 'string' } } } },
          },
        },
      },
    },
  },
  {
    ...action,
    id: 'profiles.compare',
    title: 'Compare profiles',
    input: {
      fields: {
        Names: { type: 'array', items: { type: 'string' }, minItems: 2, maxItems: 2 },
      },
    },
  },
]

const records: LogRecord[] = [
  { id: 1, at: '10:15:00', level: 'info', line: 'Counter mounted' },
  { id: 2, at: '10:15:01', level: 'warn', line: 'Slow refresh' },
  { id: 3, at: '10:15:02', level: 'error', line: 'Request failed' },
]

// Exercise real live panels against deterministic replies without a desktop relay.
export default function LiveWorkspaceFixture() {
  const { inputs } = useParams<{ inputs?: string }>()
  const [mounted, setMounted] = useState(true)
  const [showArguments, setShowArguments] = useState(false)
  const [paused, setPaused] = useState(false)
  const [logs, setLogs] = useState(records)
  const [tweaks, setTweaks] = useState(snapshot.tweaks)
  const [inspection, setInspection] = useState<Inspection>({ picking: false })
  const [reply, setReply] = useState<'ready' | 'hold' | ((accept: boolean) => void)>('ready')

  async function send(command: Command): Promise<Outcome> {
    if (
      reply === 'hold' &&
      (command.type === 'inspect.clear' ||
        command.type === 'action.run' ||
        command.type === 'tweak.set' ||
        command.type === 'tweak.revert')
    ) {
      const accepted = await new Promise<boolean>((resolve) => setReply(() => resolve))

      setReply('ready')
      if (!accepted) {
        return { ok: false, message: 'Update rejected.' }
      }
    }

    switch (command.type) {
      case 'action.run':
        return command.id === 'refresh'
          ? { ok: false, message: 'Network offline' }
          : { ok: true, result: command.input }
      case 'inspect.start':
      case 'inspect.cancel':
        if (!mounted) {
          return { ok: false, message: 'Element picking is unavailable.' }
        }

        setInspection({ ...inspection, picking: command.type === 'inspect.start' })
        break
      case 'inspect.clear':
        setInspection({ picking: false })
        break
      case 'tweak.set':
      case 'tweak.revert': {
        const override = command.type === 'tweak.set' ? command.value : null

        if (override === '') {
          return { ok: false, message: 'Title cannot be empty.' }
        }

        setTweaks(tweaks.map((entry) => (entry.id === command.id ? { ...entry, override } : entry)))
      }
    }

    return { ok: true }
  }

  return (
    <main className="devtools">
      <header className={styles.fixture}>
        <div className={styles.row}>
          <strong>Live example</strong>
          <span className={styles.caption}>Overrides</span>
          <output data-testid="overrides">
            {JSON.stringify(
              Object.fromEntries(
                tweaks
                  .filter((entry) => entry.override !== null)
                  .map((entry) => [entry.id, entry.override]),
              ),
            )}
          </output>
        </div>
        <div className={styles.row}>
          <button type="button" onClick={() => setMounted(!mounted)}>
            {mounted ? 'Unmount example' : 'Mount example'}
          </button>
          <button type="button" onClick={() => setShowArguments(!showArguments)}>
            {showArguments ? 'Hide argument example' : 'Show argument example'}
          </button>
          {showArguments && (
            <button type="button" onClick={() => setPaused(!paused)}>
              {paused ? 'Resume profiles' : 'Pause profiles'}
            </button>
          )}
          {typeof reply === 'function' ? (
            <>
              <button type="button" onClick={() => reply(true)}>
                Accept update
              </button>
              <button type="button" onClick={() => reply(false)}>
                Reject update
              </button>
            </>
          ) : (
            <button type="button" disabled={reply === 'hold'} onClick={() => setReply('hold')}>
              Hold next update
            </button>
          )}
          {inputs === 'tweak-type' && (
            <button
              onClick={() =>
                setTweaks(
                  tweaks.map((entry) =>
                    entry.id === 'step'
                      ? { ...entry, value: 'Small', override: null, input: { type: 'string' } }
                      : entry,
                  ),
                )
              }
            >
              Change step to text
            </button>
          )}
          <BrowserPick onPick={setInspection} />
        </div>
        <WorkspaceInputs
          rotateLogs={() =>
            setLogs((current) => [
              ...current.slice(1),
              { id: (current.at(-1)?.id ?? 0) + 1, at: '10:15:03', level: 'info', line: 'Retry' },
            ])
          }
        />
        {inspection.picking && (
          <button
            type="button"
            onClick={() =>
              setInspection({
                picking: false,
                element: {
                  id: 1,
                  name: 'ScoreBadge',
                  selector: 'span.score',
                  classes: ['score'],
                  tweakIds: ['step'],
                  props: { theme: { tone: 'warm', overrides: {}, shadows: [] }, counts: [17, 22] },
                  styles: { padding: '16px', display: 'inline-block' },
                },
              })
            }
          >
            Select badge in app
          </button>
        )}
      </header>
      <WorkspaceTabs
        mode="live"
        session={{
          id: 'demo',
          label: 'Web',
          snapshot: mounted
            ? {
                ...snapshot,
                actions: showArguments
                  ? expandedActions.map((item) =>
                      paused && item === createProfiles
                        ? {
                            ...item,
                            availability: { ready: false, reason: 'Directory is offline.' },
                          }
                        : item,
                    )
                  : snapshot.actions,
                tweaks,
                inspection,
              }
            : { actions: [], tweaks: [], inspection: { picking: false } },
        }}
        logs={logs}
        clearLogs={() => setLogs([])}
        send={send}
      />
    </main>
  )
}
