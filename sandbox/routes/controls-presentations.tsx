import styles from '../components/ControlsFixture.module.css'
import {
  AlertDialog,
  BottomSheet,
  ContextMenu,
  createToaster,
  Dialog,
  DropdownMenu,
  HoverCard,
  MenuItem,
  Popover,
  TextInput,
  ToastViewport,
  Tooltip,
  type Toaster,
} from 'onyxia/controls'
import { useState } from 'react'

function SaveButton({ toaster }: { toaster: Toaster }) {
  return <button type="button" onClick={() => toaster.success('Preferences saved')}>Save settings</button>
}

export default function ControlsPresentationsFixture() {
  const [dialog, setDialog] = useState(false)
  const [alert, setAlert] = useState(false)
  const [sheet, setSheet] = useState(false)
  const [lastAction, setLastAction] = useState('No action')
  const [toaster] = useState(() => createToaster())

  return (
    <>
      <main className={styles.controlsFixture}>
        <div className={styles.controlsFixtureStack}>
          <h1>Presentations</h1>
          <Dialog open={dialog} onOpenChange={setDialog} trigger="Open preferences" title="Preferences">
            <TextInput label="Project name" />
          </Dialog>
          <AlertDialog open={alert} onOpenChange={setAlert} trigger="Delete draft" title="Delete this draft?"
            description="This removes the draft from your inbox." confirmLabel="Delete"
            destructive onConfirm={() => setLastAction('Deleted')} />
          <BottomSheet open={sheet} onOpenChange={setSheet} trigger="Open inspector" title="Inspector">
            <p>Inspect the active selection.</p>
          </BottomSheet>
          <Popover trigger="More details" title="Delivery details">
            <p>Reminders arrive during the delivery window.</p>
          </Popover>
          <DropdownMenu trigger="Actions"><MenuItem onClick={() => setLastAction('Renamed')}>Rename</MenuItem></DropdownMenu>
          <ContextMenu trigger={<button type="button">Draft context actions</button>}>
            <MenuItem onClick={() => setLastAction('Archived')}>Archive draft</MenuItem>
          </ContextMenu>
          <output data-testid="last-action">{lastAction}</output>
          <Tooltip text="Saved changes sync across devices."><button type="button">About sync</button></Tooltip>
          <HoverCard href="/controls" label="Controls preview" content={<p>Inputs, selections, and shared controls.</p>}>
            Browse controls
          </HoverCard>
          <SaveButton toaster={toaster} />
        </div>
      </main>
      <ToastViewport toaster={toaster} />
    </>
  )
}
