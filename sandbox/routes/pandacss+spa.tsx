import '../styled-system/styles.css'
import { css } from '../styled-system/css/index.mjs'
import {
  onyxiaChart,
  onyxiaButton,
  onyxiaCheckboxList,
  onyxiaSelect,
  onyxiaSlider,
  onyxiaTextInput,
} from '../styled-system/recipes/index.mjs'
import {
  CheckboxList,
  Select as ControlSelect,
  Slider,
  TextInput,
} from 'onyxia/controls'
import { Chart as BaseChart } from 'onyxia/charts'
import {
  createButton,
  createControl,
  createSelect,
  createSlotControl,
} from 'onyxia/pandacss'
import { useState } from 'react'

const Button = createButton(onyxiaButton)
const Chart = createControl(BaseChart, onyxiaChart)
const ThemedTextInput = createControl(TextInput, onyxiaTextInput)
const ThemedCheckboxList = createControl(CheckboxList, onyxiaCheckboxList)
const ThemedSlider = createSlotControl(Slider, onyxiaSlider)
const Select = createSelect(onyxiaSelect)

const options = [
  { value: 'email', label: 'Email', description: 'Weekly summary and alerts' },
  { value: 'push', label: 'Push notifications' },
  { value: 'sms', label: 'Text messages', disabled: true },
]

export default function PandaCSSFixture() {
  const [channels, setChannels] = useState(['email'])
  const [volume, setVolume] = useState(55)
  const [project, setProject] = useState('')
  const [workspace, setWorkspace] = useState<string | null>(null)

  return (
    <main
      className={css({
        display: 'flex',
        flexDirection: 'column',
        gap: '6',
        width: 'full',
        maxWidth: '42rem',
        marginInline: 'auto',
        padding: '8',
        color: 'onyxia.foreground',
        backgroundColor: 'onyxia.background',
        fontFamily: 'sans',
      })}
    >
      <header
        className={css({ display: 'flex', flexDirection: 'column', gap: '2' })}
      >
        <p
          className={css({ color: 'onyxia.muted', fontSize: 'sm', margin: 0 })}
        >
          Onyxia controls styled with Panda CSS
        </p>
        <h1 className={css({ fontSize: '2xl', lineHeight: 1.15, margin: 0 })}>
          App-owned defaults and variants
        </h1>
        <p className={css({ color: 'onyxia.muted', margin: 0 })}>
          These recipes inherit the preset defaults, then add this app’s brand
          variant and token choices.
        </p>
      </header>

      <section
        className={css({
          display: 'flex',
          flexDirection: 'column',
          gap: '4',
          padding: '5',
          borderWidth: '1px',
          borderColor: 'onyxia.border',
          borderRadius: 'lg',
        })}
      >
        <h2 className={css({ fontSize: 'lg', margin: 0 })}>Recipe variants</h2>
        <ThemedTextInput
          label="Project name"
          value={project}
          onValueChange={setProject}
          placeholder="e.g. Polaris"
          variants={{ variant: 'brand', size: 'lg' }}
        />
        <ThemedCheckboxList
          label="Notification channels"
          options={options}
          value={channels}
          onValueChange={setChannels}
          variants={{ size: 'sm', variant: 'filled' }}
        />
        <ThemedSlider
          label="Alert volume"
          value={volume}
          onValueChange={(value) =>
            setVolume(typeof value === 'number' ? value : (value[0] ?? 0))
          }
          showValue
          variants={{ size: 'lg' }}
          classNames={{
            track: css({ backgroundColor: 'onyxia.accent' }),
            thumb: css({ backgroundColor: 'onyxia.primary' }),
          }}
        />
        <div className={css({ display: 'flex', flexWrap: 'wrap', gap: '3' })}>
          <Button variants={{ variant: 'brand', size: 'lg' }}>
            Create project
          </Button>
          <Button variants={{ variant: 'outline', size: 'lg' }}>Cancel</Button>
        </div>
      </section>

      <section
        className={css({
          display: 'flex',
          flexDirection: 'column',
          gap: '4',
          padding: '5',
          borderWidth: '1px',
          borderColor: 'onyxia.border',
          borderRadius: 'lg',
        })}
      >
        <h2 className={css({ fontSize: 'lg', margin: 0 })}>
          Custom Select sheet
        </h2>
        <p className={css({ color: 'onyxia.muted', margin: 0 })}>
          The sheet is rendered by Onyxia and can be forced on desktop for
          inspection. On small touch screens, <code>auto</code> selects it by
          default.
        </p>
        <Select
          label="Workspace"
          value={workspace}
          onValueChange={setWorkspace}
          options={[
            { value: 'design', label: 'Design system' },
            { value: 'platform', label: 'Platform team' },
            { value: 'research', label: 'Research' },
          ]}
          presentation="sheet"
          variants={{ variant: 'brand', size: 'lg', density: 'compact' }}
          classNames={{
            content: css({ boxShadow: '0 -12px 40px rgb(0 0 0 / 0.18)' }),
          }}
        />
        <p
          className={css({ color: 'onyxia.muted', fontSize: 'sm', margin: 0 })}
        >
          The generated Select recipe also has the app-defined{' '}
          <code>density</code> axis. Open the control to inspect the custom
          bottom sheet.
        </p>
      </section>

      <ControlSelect
        label="Unbound primitive"
        options={[{ value: 'base', label: 'Base control, no Panda recipe' }]}
        presentation="popover"
        unstyled
        className={css({ maxWidth: '24rem' })}
        classNames={{
          field: css({ display: 'flex', flexDirection: 'column', gap: '2' }),
          label: css({ fontSize: 'sm', fontWeight: 'semibold' }),
          root: css({ position: 'relative' }),
          actions: css({ display: 'flex', alignItems: 'center' }),
          trigger: css({
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            width: 'full',
            minHeight: '10',
            paddingInline: '3',
            borderWidth: '1px',
            borderColor: 'onyxia.border',
            borderRadius: 'md',
            backgroundColor: 'onyxia.background',
            color: 'onyxia.foreground',
          }),
          icon: css({ marginInlineStart: '3', color: 'onyxia.muted' }),
          content: css({
            position: 'absolute',
            insetInline: '0',
            top: '100%',
            zIndex: '10',
            padding: '2',
            borderWidth: '1px',
            borderColor: 'onyxia.border',
            borderRadius: 'md',
            backgroundColor: 'onyxia.background',
          }),
          list: css({
            display: 'flex',
            flexDirection: 'column',
            gap: '1',
            maxHeight: '40',
            overflowY: 'auto',
          }),
          item: css({
            padding: '3',
            borderRadius: 'sm',
            '&[aria-selected="true"]': { backgroundColor: 'onyxia.accent' },
            _hover: { backgroundColor: 'onyxia.accent' },
          }),
        }}
      />
      <section
        className={css({
          display: 'flex',
          flexDirection: 'column',
          gap: '4',
          padding: '5',
          borderWidth: '1px',
          borderColor: 'onyxia.border',
          borderRadius: 'lg',
        })}
      >
        <h2 className={css({ fontSize: 'lg', margin: 0 })}>
          Specialized recipe tokens
        </h2>
        <p className={css({ color: 'onyxia.muted', margin: 0 })}>
          This Chart uses the preset&apos;s semantic series colors. Its first
          series is overridden with the app&apos;s primary token.
        </p>
        <Chart
          type="bar"
          width={320}
          height={180}
          accessibilityLabel="Weekly revenue"
          data={[
            { x: 'Week 1', y: 12 },
            { x: 'Week 2', y: 18 },
            { x: 'Week 3', y: 15 },
          ]}
        />
      </section>
    </main>
  )
}
