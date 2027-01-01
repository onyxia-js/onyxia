import { useTweak } from 'onyxia/tweaks'
import { SessionFixture } from '../components/SessionFixture'
import type { SaveResult } from 'onyxia/files'
import { useAppCommand } from 'onyxia/app-commands'
import { WorkspaceInputs } from '../components/WorkspaceInputs'
import { useParams } from 'one'
import { Fragment, useEffect, useState } from 'react'
import { recordDevtoolsStyle } from '@onyxia-js/devtools/bridge'
import { preview, usePreview } from '@onyxia-js/devtools/preview'
import { PreviewWindow } from '@onyxia-js/devtools/preview/window'
import { GalleryCatalog } from '../../components/GalleryCatalog'

const sample = preview(
  ({ size }: { size: string }) => {
    if (size === 'invalid') {
      throw new Error('Unsupported size')
    }

    if (size === 'blank') {
      throw ''
    }

    return <span>{`Size ${size}`}</span>
  },
  {
    size: ['small', 'medium', 'large', 'invalid', 'blank'],
  },
)

const badge = preview(
  ({ scale }: { scale: number | string }) => <span>{typeof scale + ' ' + scale}</span>,
  { scale: [2, '2'] },
)

const limited = preview(({ size }: { size: string }) => <span>{'Limited size ' + size}</span>, {
  size: ['small', 'medium'],
})

function createExamples(names = ['Removed', 'Working', 'Compact']) {
  let missing = true

  return names.map((name) => ({
    id: name,
    group: name === 'Compact' ? 'Badge' : 'Samples',
    groupId: name === 'Compact' ? 'badge' : 'samples',
    name,
    exportName: name,
    source:
      name === 'Compact'
        ? 'components/checkout/Compact.preview.tsx'
        : 'components/' + name + '.preview.tsx',
    line: 1,
    load: async () => {
      // Simulate a missing export restored before the next load of this example.
      if (name === 'Removed' && missing) {
        missing = false
        return {}
      }

      if (name === 'Compact') {
        return { [name]: badge({ scale: 2 }) }
      }

      return { [name]: sample({ size: name === 'Working' ? 'medium' : 'small' }) }
    },
  }))
}

function namedExamples() {
  const group = 'CheckoutConfirmationButton'
  const names = [
    'Confirm order while the payment processor is unavailable',
    'LOYALTY_CARD_VERIFICATION_REQUIRED',
    'Compact',
  ]

  return createExamples(names).map((entry) => ({
    ...entry,
    group: entry.name === 'Compact' ? 'CheckoutConfirmationIndicator' : group,
  }))
}

function InspectorStyles({ children }: { children?: React.ReactNode }) {
  const tokens = Array.from({ length: 40 }, (_, i) => 'responsive_style_' + i).join(' ')

  return <div className={recordDevtoolsStyle(tokens, 'Card.tsx:8', 'styles.card')}>{children}</div>
}

function InspectorActions({ children }: { children?: React.ReactNode }) {
  const scope = usePreview()
  const { inputs } = useParams<{ inputs?: string }>()

  useEffect(() => {
    if (inputs === 'action-names') {
      return scope.register('RebuildDevelopmentWorkspaceSearchIndexForAllConnectedProjects', () => {
        throw new Error('DevelopmentWorkspaceSearchIndexRebuildUnavailable')
      })
    }
  }, [inputs, scope])

  const [replaced, replace] = useState(false)
  const [finish, setFinish] = useState<(ok: boolean) => void>()

  useEffect(
    () =>
      scope.register('Generate', async () => {
        if (replaced) {
          scope.log('Replacement ran')
          return
        }

        const ok = await new Promise<boolean>((resolve) => setFinish(() => resolve))

        setFinish(undefined)
        if (!ok) {
          throw new Error('Generator unavailable')
        }

        scope.log('Generated')
      }),
    [scope, replaced],
  )

  return (
    <>
      {children}
      {finish && (
        <>
          <button onClick={() => finish(false)}>Reject generation</button>
          <button onClick={() => replace(true)}>Replace generator</button>
          <button onClick={() => finish(true)}>Finish generation</button>
        </>
      )}
    </>
  )
}

function InspectorTweaks({ children }: { children?: React.ReactNode }) {
  const accent = useTweak('#2563eb', { name: 'Accent', input: { type: 'color' } })
  const offset = useTweak(
    { x: 0, y: 0 },
    {
      name: 'Offset',
      input: { type: 'xy', xAxis: { min: -10, max: 10 }, yAxis: { min: -10, max: 10 } },
    },
  )

  const curve = useTweak([0.25, 0.1, 0.25, 1], { name: 'Curve', input: { type: 'easing' } })
  const spring = useTweak(
    { stiffness: 170, damping: 18 },
    { name: 'Bounce', input: { type: 'spring' } },
  )

  return (
    <>
      {children}
      <output data-testid="tweak-values">
        {[accent, offset.x, offset.y, ...curve, spring.stiffness, spring.damping].join(' ')}
      </output>
    </>
  )
}

function RenameCommand() {
  const [delay, setDelay] = useState<'ready' | 'hold' | (() => void)>('ready')
  const [online, setOnline] = useState(true)
  const [name, setName] = useState('')

  useAppCommand({
    id: 'sample.restore',
    group: 'Example',
    title: 'Restore',
    run: () => setName('Example'),
  })

  useAppCommand({
    id: 'project.restore',
    group: 'Project',
    title: 'Restore',
    run: () => setName('Project'),
  })

  useAppCommand({
    id: 'sample.rename',
    title: 'Rename',
    input: { fields: { name: { type: 'string' } } },
    availability: {
      ready: () => (online ? true : { ready: false, reason: 'Reconnect to rename.' }),
    },
    async run(input) {
      if (delay === 'hold') {
        await new Promise<void>((resolve) => setDelay(() => resolve))
      }

      setName(String(input.name))
    },
  })

  return (
    <>
      <button onClick={() => setOnline(!online)}>{online ? 'Disconnect' : 'Reconnect'}</button>
      <button
        disabled={delay === 'hold'}
        onClick={() => {
          if (typeof delay === 'function') {
            delay()
            setDelay('ready')
          } else {
            setDelay('hold')
          }
        }}
      >
        {typeof delay === 'function' ? 'Finish rename' : 'Hold rename'}
      </button>
      <output data-testid="renamed">{name}</output>
    </>
  )
}

// Exercise host callbacks with inert destinations. one/test supplies the HTTP responses.
export default function HostFixture() {
  const { mediaPort, inputs } = useParams<{ mediaPort?: string; inputs?: string }>()
  const [entries, setEntries] = useState(() => {
    if (inputs === 'names') {
      return namedExamples()
    }

    if (inputs === 'broken') {
      return createExamples().map((entry) => {
        if (entry.name === 'Removed') {
          return {
            ...entry,
            load: () => {
              throw new TypeError('CheckoutConfirmationComponentUnavailable')
            },
          }
        }

        if (entry.name === 'Compact') {
          return { ...entry, load: () => Promise.reject(Object.create(null)) }
        }

        return entry
      })
    }

    if (inputs === 'long-list') {
      return createExamples([
        ...Array.from({ length: 40 }, (_, index) => 'Sample ' + index),
        'Compact',
      ])
    }

    return createExamples()
  })

  const [screen, setScreen] = useState('')
  const [receipt, setReceipt] = useState('')
  const [finishSave, setFinishSave] = useState<(result: SaveResult) => void>()
  const [pinned, setPinned] = useState(false)

  if (screen === 'viewer') {
    return <SessionFixture />
  }

  if (screen === 'catalog') {
    return (
      <>
        <WorkspaceInputs />
        <output data-testid="receipt">{receipt}</output>
        {finishSave && (
          <>
            <button onClick={() => finishSave('cancelled')}>Cancel save</button>
            <button onClick={() => finishSave('unsupported')}>Report unsupported</button>
            <button onClick={() => finishSave('saved')}>Complete save</button>
          </>
        )}
        <GalleryCatalog
          host={
            mediaPort && /^\d{1,5}$/.test(mediaPort)
              ? 'http://127.0.0.1:' + mediaPort
              : 'https://gallery.invalid'
          }
          save={async (name, bytes) => {
            setReceipt(name + ' ' + Array.from(bytes).join(','))

            const result = await new Promise<SaveResult>((resolve) => setFinishSave(() => resolve))

            setFinishSave(undefined)
            return result
          }}
        />
      </>
    )
  }

  if (screen) {
    return (
      <>
        <WorkspaceInputs />
        {screen === 'rename' && <RenameCommand />}
        {inputs === 'catalog' && (
          <>
            <button onClick={() => setEntries(entries.map((entry) => ({ ...entry })))}>
              Refresh exports
            </button>
            <button onClick={() => setEntries(createExamples())}>Reset exports</button>
            <button
              onClick={() =>
                setEntries(
                  entries.map((entry) => ({
                    ...entry,
                    load: async () => ({ [entry.name]: limited({ size: 'small' }) }),
                  })),
                )
              }
            >
              Limit sizes
            </button>
          </>
        )}
        {inputs === 'pin' && (
          <output data-testid="window-level">{pinned ? 'floating' : 'normal'}</output>
        )}
        <PreviewWindow
          onKeepOnTopChange={setPinned}
          previews={screen === 'empty' ? [] : entries}
          Setup={
            inputs === 'clipboard'
              ? InspectorStyles
              : screen === 'tweaks'
                ? InspectorTweaks
                : screen === 'actions'
                  ? InspectorActions
                  : Fragment
          }
          endpoint="https://preview.invalid"
        />
      </>
    )
  }

  return (
    <main>
      <button onClick={() => setScreen('viewer')}>Viewer</button>
      <button onClick={() => setScreen('catalog')}>Catalog</button>
      <button onClick={() => setScreen('empty')}>Empty previews</button>
      <button onClick={() => setScreen('rename')}>Rename example</button>
      <button onClick={() => setScreen('actions')}>Action example</button>
      <button onClick={() => setScreen('tweaks')}>Tweak example</button>
      <button onClick={() => setScreen('examples')}>Examples</button>
    </main>
  )
}
