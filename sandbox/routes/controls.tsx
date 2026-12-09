import styles from '../components/ControlsFixture.module.css'
import { Link } from 'one'
import {
  NumberInput,
  DateInput,
  DateTimeInput,
  ProgressBar,
  SearchInput,
  SegmentedControl,
  Select,
  Slider,
  Spinner,
  Switch,
  Tabs,
  TextArea,
  TextInput,
  TimeInput,
  ToggleButton,
  ToggleButtonGroup,
} from 'onyxia/controls'
import { useState } from 'react'

const choices = [
  { value: 'inbox', label: 'Inbox', description: 'New messages' },
  { value: 'archive', label: 'Archive', disabled: true },
  { value: 'later', label: 'Later' },
]

export default function ControlsFixture() {
  const [notifications, setNotifications] = useState(true)
  const [amount, setAmount] = useState(40)
  const [folder, setFolder] = useState<string | null>(null)
  const [tags, setTags] = useState<string[]>([])
  const [name, setName] = useState('')
  const [notes, setNotes] = useState('')
  const [date, setDate] = useState<Date | null>(() => new Date(2026, 11, 8, 9, 30))

  return (
    <main className={styles['controls-fixture']}>
      <div className={styles['controls-fixture-stack']}>
        <h1>Controls</h1>
        <Switch label="Notifications" checked={notifications} onCheckedChange={setNotifications} data-testid="notifications" />
        <output data-testid="notification-state">{notifications ? 'Notifications on' : 'Notifications off'}</output>
        <Switch label="Managed by your administrator" defaultChecked disabled size="small" />
        <TextInput label="Display name" value={name} onValueChange={setName} clearable placeholder="Ada" data-testid="display-name" />
        <output data-testid="name-value">{name || 'Name empty'}</output>
        <TextInput label="Password" type="password" autoComplete="new-password" placeholder="Password" />
        <SearchInput label="Search settings" />
        <NumberInput label="Retries" min={0} max={10} step={1} defaultValue={3} />
        <TextArea label="Notes" value={notes} onValueChange={setNotes} error="Enter at least ten characters." rows={3} data-testid="notes" />
        <output data-testid="notes-length">{notes.length} characters</output>
        <TextInput label="Account" value="Personal" readOnly />
        <Slider label="Volume" value={amount} onValueChange={setAmount} showValue step={5} />
        <output data-testid="volume-value">{amount}% volume</output>
        <Slider label="Price range" defaultValue={[15, 80]} minStepsBetweenValues={2} showValue />
        <Select label="Move to" value={folder} onValueChange={setFolder} options={choices} />
        <output data-testid="folder-value">{folder ?? 'No folder'}</output>
        <Select label="Tags" multiple searchable selectAll clearable value={tags} onValueChange={setTags} options={choices} />
        <output data-testid="tag-value">{tags.join(', ') || 'No tags'}</output>
        <DateInput label="Date" value={date} onValueChange={setDate} />
        <TimeInput label="Time" value={date} onValueChange={setDate} />
        <DateTimeInput label="Reminder" value={date} onValueChange={setDate} />
        <ToggleButtonGroup aria-label="Text formatting" multiple defaultValue={['bold']}>
          <ToggleButton value="bold">Bold</ToggleButton>
          <ToggleButton value="italic">Italic</ToggleButton>
        </ToggleButtonGroup>
        <SegmentedControl label="Mailbox" options={choices} fill />
        <Tabs label="Details" options={[
          { value: 'overview', label: 'Overview', panel: <p>Overview panel</p> },
          { value: 'history', label: 'History', panel: <p>History panel</p> },
        ]} />
        <ProgressBar label="Upload progress" value={amount} showValue />
        <ProgressBar label="Importing data" value={null} variant="neutral" />
        <Spinner label="Syncing">Syncing</Spinner>
        <Link href="/controls-presentations">Presentation controls</Link>
      </div>
    </main>
  )
}
