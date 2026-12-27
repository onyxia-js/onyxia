import '../styled-system/styles.css'
import { One, SchemeProvider, useSearchParams } from 'one'
import { useEffect, useState } from 'react'
import { Input } from 'one/ui'
import { names } from '../catalog'
import * as C from 'onyxia/controls'
import * as r from '../styled-system/recipes/index.mjs'
import { createButton, createSelect } from 'onyxia/pandacss'
import { CommandPalette } from 'onyxia/app-commands/palette'
import { Lightbox } from 'onyxia/lightbox'
import { ImageCrop } from 'onyxia/image-crop'
import { Chart } from 'onyxia/charts'
import { PowerSearch, createPowerSearchConfig } from 'onyxia/power-search'
import { DataGrid } from 'onyxia/data-grid'
import { RichTextEditor } from 'onyxia/richtext'
import src from '../../assets/image-crop-fixture.png'
const options = [
  { label: 'Design', value: 'design' },
  { label: 'Research', value: 'research' },
  { label: 'Archive', value: 'archive', disabled: true },
]
// One's iOS Input keeps its value on the system editor. Seed the custom editor too.
const projectName = 'Atlas'
const team = { label: 'Team', options, defaultValue: 'design' }
const Button = createButton(r.onyxiaButton)
const Select = createSelect(r.onyxiaSelect)
const toaster = C.createToaster({ duration: Infinity })
toaster.add({ title: 'Changes saved', type: 'success' })
const noop = () => {}
const config = createPowerSearchConfig({
  fields: [{ key: 'team', label: 'Team', operators: [{ key: 'is', label: 'is', kind: 'text' }] }],
})
const menu = (
  <C.MenuItem onClick={noop} className={r.onyxiaMenuItem()}>
    Duplicate
  </C.MenuItem>
)
function Interactions() {
  const [enabled, setEnabled] = useState(false)
  const [count, setCount] = useState(0)
  return (
    <>
      <Button onClick={() => setCount(count + 1)}>Add</Button>
      <C.Switch
        className={r.onyxiaSwitch()}
        label="Notifications"
        checked={enabled}
        onCheckedChange={setEnabled}
      />
      <span>
        {count} updates, notifications {enabled ? 'on' : 'off'}
      </span>
    </>
  )
}

const examples = {
  Interactions,
  SelectSizes: () => (
    <div style={{ width: 200, display: 'flex', flexDirection: 'column', gap: 12 }}>
      <Select {...team} variants={{ size: 'sm' }} label="Small" />
      <Select {...team} variants={{ size: 'md' }} label="Medium" disabled />
      <Select {...team} variants={{ size: 'lg' }} label="Large" error="Choose another team" />
      <Select
        {...team}
        variants={{ size: 'xl' }}
        label="Extra large"
        options={[{ value: 'design', label: 'International design and development team' }]}
      />
    </div>
  ),
  Button: () => (
    <>
      <Button>Save changes</Button>
      <Button variants={{ variant: 'outline' }}>Cancel</Button>
      <Button disabled>Save changes</Button>
    </>
  ),
  Field: () => (
    <C.Field className={r.onyxiaField()} label="Project" description="Visible to your team">
      <Input
        className={r.onyxiaTextInput()}
        defaultValue={projectName}
        render={<input defaultValue={projectName} />}
      />
    </C.Field>
  ),
  TextInput: () => (
    <>
      <C.TextInput className={r.onyxiaTextInput()} label="Project" defaultValue={projectName} />
      <C.TextInput className={r.onyxiaTextInput()} label="Project" error="Enter a project name" />
      <C.TextInput
        className={r.onyxiaTextInput()}
        label="Project"
        defaultValue="Archive"
        disabled
      />
    </>
  ),
  TextArea: () => (
    <C.TextArea
      className={r.onyxiaTextArea()}
      label="Notes"
      defaultValue="Review the launch checklist."
    />
  ),
  SearchInput: () => (
    <C.SearchInput
      className={r.onyxiaSearchInput()}
      label="Search"
      defaultValue={projectName}
      clearable
    />
  ),
  NumberInput: () => (
    <C.NumberInput className={r.onyxiaNumberInput()} label="Seats" defaultValue={12} />
  ),
  PinInput: () => (
    <C.PinInput className={r.onyxiaPinInput()} label="Access code" defaultValue="425" />
  ),
  DateInput: () => (
    <C.DateInput
      className={r.onyxiaDateInput()}
      label="Launch"
      defaultValue={new Date(2026, 4, 18, 9, 30)}
    />
  ),
  TimeInput: () => (
    <C.TimeInput
      className={r.onyxiaTimeInput()}
      label="Start"
      defaultValue={new Date(2026, 4, 18, 9, 30)}
    />
  ),
  DateTimeInput: () => (
    <C.DateTimeInput
      className={r.onyxiaDateTimeInput()}
      label="Launch"
      defaultValue={new Date(2026, 4, 18, 9, 30)}
    />
  ),
  DateRangeInput: () => (
    <C.DateRangeInput
      className={r.onyxiaDateRangeInput()}
      label="Sprint"
      defaultValue={{ start: '2026-05-18', end: '2026-05-28' }}
    />
  ),
  Calendar: () => (
    <C.Calendar className={r.onyxiaCalendar()} initialMonth="2026-05" defaultValue="2026-05-18" />
  ),
  Select: () => <Select {...team} />,
  CheckboxInput: () => (
    <>
      <C.CheckboxInput className={r.onyxiaCheckboxInput()} label="Email" defaultChecked />
      <C.CheckboxInput className={r.onyxiaCheckboxInput()} label="Push" />
      <C.CheckboxInput className={r.onyxiaCheckboxInput()} label="SMS" disabled />
    </>
  ),
  CheckboxList: () => (
    <C.CheckboxList className={r.onyxiaCheckboxList()} {...team} defaultValue={['design']} />
  ),
  RadioList: () => <C.RadioList className={r.onyxiaRadioList()} {...team} />,
  Switch: () => (
    <>
      <C.Switch className={r.onyxiaSwitch()} label="Notifications" defaultChecked />
      <C.Switch className={r.onyxiaSwitch()} label="Daily digest" />
    </>
  ),
  ToggleButton: () => (
    <C.ToggleButton className={r.onyxiaToggleButton()} defaultPressed>
      Follow
    </C.ToggleButton>
  ),
  ToggleButtonGroup: () => (
    <C.ToggleButtonGroup
      className={r.onyxiaToggleButtonGroup()}
      aria-label="Format"
      multiple
      defaultValue={['bold']}
    >
      <C.ToggleButton className={r.onyxiaToggleButton()} value="bold">
        Bold
      </C.ToggleButton>
      <C.ToggleButton className={r.onyxiaToggleButton()} value="italic">
        Italic
      </C.ToggleButton>
    </C.ToggleButtonGroup>
  ),
  SegmentedControl: () => <C.SegmentedControl className={r.onyxiaSegmentedControl()} {...team} />,
  Tabs: () => (
    <C.Tabs
      className={r.onyxiaTabs()}
      {...team}
      options={options.map((o) => ({ ...o, panel: o.label + ' projects' }))}
    />
  ),
  Rating: () => <C.InputRating className={r.onyxiaRating()} label="Review" defaultValue={4} />,
  ComplexSelector: () => (
    <C.ComplexSelector
      className={r.onyxiaComplexSelector()}
      label="Team"
      defaultValue="Design"
      renderValue={String}
    >
      {() => 'Design'}
    </C.ComplexSelector>
  ),
  Typeahead: () => (
    <C.Typeahead className={r.onyxiaTypeahead()} {...team} defaultValue={options[0]} />
  ),
  Tokenizer: () => (
    <C.Tokenizer className={r.onyxiaTokenizer()} {...team} defaultValue={options.slice(0, 2)} />
  ),
  Slider: () => <C.Slider classNames={r.onyxiaSlider()} label="Volume" defaultValue={65} />,
  Stepper: () => <C.Stepper classNames={r.onyxiaStepper()} label="Copies" defaultValue={3} />,
  AngleInput: () => (
    <C.AngleInput classNames={r.onyxiaAngleInput()} label="Rotation" defaultValue={45} />
  ),
  AnchorPicker: () => (
    <C.AnchorPicker classNames={r.onyxiaAnchorPicker()} label="Origin" defaultValue="top left" />
  ),
  VectorInput: () => <C.VectorInput classNames={r.onyxiaVectorInput()} label="Position" />,
  XYPad: () => (
    <C.XYPad
      className={r.onyxiaXYPad()}
      xAxis={{ min: 0, max: 10, step: 1 }}
      yAxis={{ min: 0, max: 10, step: 1 }}
      defaultValue={{ x: 3, y: 5 }}
      label="Position"
    />
  ),
  SeedInput: () => <C.SeedInput classNames={r.onyxiaSeedInput()} label="Seed" defaultValue={357} />,
  ProgressEditor: () => <C.ProgressEditor classNames={r.onyxiaProgressEditor()} label="Playback" />,
  Monitor: () => <C.Monitor classNames={r.onyxiaMonitor()} label="Frames" read={() => 60} />,
  PathEditor: () => <C.PathEditor classNames={r.onyxiaPathEditor()} label="Curve" />,
  SpringEditor: () => <C.SpringEditor className={r.onyxiaSpringEditor()} label="Spring" />,
  EasingEditor: () => <C.EasingEditor className={r.onyxiaEasingEditor()} label="Timing" />,
  GradientPicker: () => <C.GradientPicker classNames={r.onyxiaGradientPicker()} label="Fill" />,
  ColorPicker: () => (
    <C.ColorPicker className={r.onyxiaColorPicker()} label="Fill" defaultValue="#397cc9" />
  ),
  ColorArea: () => (
    <C.ColorPicker className={r.onyxiaColorPicker()} label="Fill" defaultValue="#397cc9">
      <C.ColorArea className={r.onyxiaColorArea()} />
    </C.ColorPicker>
  ),
  ColorSlider: () => (
    <C.ColorPicker className={r.onyxiaColorPicker()} label="Hue" defaultValue="#397cc9">
      <C.ColorSlider className={r.onyxiaColorSlider()} channel="hue" />
    </C.ColorPicker>
  ),
  ColorField: () => (
    <C.ColorPicker className={r.onyxiaColorPicker()} label="Fill" defaultValue="#397cc9">
      <C.ColorField className={r.onyxiaColorField()} />
    </C.ColorPicker>
  ),
  ColorSwatch: () => (
    <C.ColorPicker label="Fill" defaultValue="#397cc9">
      <C.ColorSwatch className={r.onyxiaColorSwatch()} />
    </C.ColorPicker>
  ),
  Accordion: () => (
    <C.Accordion
      className={r.onyxiaAccordion()}
      defaultValue={['design']}
      sections={options.map((o) => ({ ...o, title: o.label, children: 'View projects' }))}
    />
  ),
  Collapsible: () => (
    <C.Collapsible className={r.onyxiaCollapsible()} trigger="Details" defaultOpen>
      Updated yesterday
    </C.Collapsible>
  ),
  Popover: () => (
    <C.Popover className={r.onyxiaPopover()} defaultOpen title="Project" trigger="Details">
      Updated yesterday
    </C.Popover>
  ),
  HoverCard: () => (
    <C.HoverCard className={r.onyxiaHoverCard()} href="#" defaultOpen content="Product designer">
      Alex Morgan
    </C.HoverCard>
  ),
  Dialog: () => (
    <C.Dialog className={r.onyxiaDialog()} defaultOpen title="New project">
      Choose a workspace.
    </C.Dialog>
  ),
  AlertDialog: () => (
    <C.AlertDialog
      className={r.onyxiaAlertDialog()}
      open
      onOpenChange={noop}
      title="Archive project?"
      confirmLabel="Archive"
      onConfirm={noop}
    />
  ),
  BottomSheet: () => (
    <C.BottomSheet className={r.onyxiaBottomSheet()} defaultOpen title="Share project">
      Copy link
    </C.BottomSheet>
  ),
  DropdownMenu: () => (
    <C.DropdownMenu className={r.onyxiaDropdownMenu()} trigger="Actions">
      {menu}
    </C.DropdownMenu>
  ),
  ContextMenu: () => (
    <C.ContextMenu
      className={r.onyxiaContextMenu()}
      trigger={<button className={r.onyxiaButton({ variant: 'outline' })}>Project actions</button>}
    >
      {menu}
    </C.ContextMenu>
  ),
  MenuItem: () => (
    <C.DropdownMenu className={r.onyxiaDropdownMenu()} trigger="Edit">
      {menu}
      <C.MenuItem className={r.onyxiaMenuItem()} disabled onClick={noop}>
        Archive
      </C.MenuItem>
    </C.DropdownMenu>
  ),
  Tooltip: () => (
    <C.Tooltip className={r.onyxiaTooltip()} text="Save changes">
      <button className={r.onyxiaButton({ variant: 'outline' })}>Save</button>
    </C.Tooltip>
  ),
  ToastViewport: () => <C.ToastViewport className={r.onyxiaToastViewport()} toaster={toaster} />,
  CommandPalette: () => (
    <CommandPalette
      classNames={r.onyxiaCommandPalette()}
      unstyled
      open
      commands={options.map((o) => ({ ...o, run: noop }))}
    />
  ),
  ProgressBar: () => <C.ProgressBar className={r.onyxiaProgressBar()} label="Upload" value={65} />,
  Spinner: () => <C.Spinner className={r.onyxiaSpinner()} label="Loading" />,
  Meter: () => <C.Meter className={r.onyxiaMeter()} label="Storage" value={65} max={100} />,
  Chart: () => (
    <Chart
      className={r.onyxiaChart()}
      accessibilityLabel="Projects"
      width={320}
      height={180}
      type="bar"
      data={[
        { x: 'May', y: 12 },
        { x: 'Jun', y: 24 },
        { x: 'Jul', y: 18 },
      ]}
    />
  ),
  PowerSearch: () => (
    <PowerSearch
      className={r.onyxiaPowerSearch()}
      config={config}
      filters={[{ id: '1', field: 'team', operator: 'is', value: 'Design' }]}
      onChange={noop}
    />
  ),
  DataGrid: () => (
    <DataGrid
      label="Teams"
      className={r.onyxiaDataGrid()}
      height={200}
      options={{
        data: options,
        columns: [
          { accessorKey: 'label', header: 'Team' },
          { accessorKey: 'value', header: 'Key' },
        ],
      }}
    />
  ),
  RichTextEditor: () => (
    <RichTextEditor
      className={r.onyxiaRichTextEditor()}
      label="Notes"
      defaultHTML="<p>Review <strong>Atlas</strong> today.</p>"
    />
  ),
  ImageCrop: () => (
    <ImageCrop
      className={r.onyxiaImageCrop()}
      src={src}
      alt="Sample"
      imageWidth={640}
      imageHeight={400}
      width={320}
      height={200}
      crop={{ unit: 'px', x: 120, y: 80, width: 200, height: 200 }}
      onChange={noop}
      ruleOfThirds
    />
  ),
  Lightbox: () => (
    <Lightbox
      classNames={r.onyxiaLightbox()}
      unstyled
      open
      media={[{ type: 'image', src, alt: 'Sample' }]}
      index={0}
      onIndexChange={noop}
      onOpenChange={noop}
    />
  ),
  SelectOpen: () => <Select {...team} id="gallery-open" />,
}

const endpoint = 'http://127.0.0.1:46781/' + One.platform
export default function Gallery() {
  const params = useSearchParams()
  const example = params.get('example')
  const requested = names.findIndex((name) => name === example)
  const [index, setIndex] = useState(0)
  useEffect(() => {
    if (example) return
    let disposed = false
    async function poll() {
      try {
        const response = await fetch(endpoint + '?shown=' + index)
        const next = Number(await response.text())
        if (
          !disposed &&
          Number.isInteger(next) &&
          next >= 0 &&
          next < names.length * 2 &&
          next !== index
        ) {
          setIndex(next)
          return
        }
      } catch {
        // The capture server may start after the app.
      }
      if (!disposed) setTimeout(poll, 100)
    }
    const timer = setTimeout(poll, 350)
    return () => {
      disposed = true
      clearTimeout(timer)
    }
  }, [index, example])
  const name = names[example ? Math.max(0, requested) : index % names.length]
  const Example = examples[name]
  const dark = example ? params.get('theme') === 'dark' : index >= names.length
  const scheme = dark ? 'dark' : 'light'
  return (
    <SchemeProvider forceScheme={scheme}>
      <main
        key={index}
        className={scheme}
        style={{
          colorScheme: scheme,
          fontFamily: 'var(--fonts-sans)',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          minHeight: '100vh',
          backgroundColor: 'var(--colors-onyxia-background)',
          color: 'var(--colors-onyxia-foreground)',
          paddingTop: 100,
        }}
      >
        <section style={{ width: 340, display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div style={{ fontSize: 13, fontWeight: 600, opacity: 0.65 }}>{name}</div>
          <Example />
        </section>
      </main>
    </SchemeProvider>
  )
}
