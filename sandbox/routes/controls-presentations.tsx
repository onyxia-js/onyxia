import styles from '../components/ControlsFixture.module.css'
import { Toast } from 'one/ui'
import {
  AlertDialog, BottomSheet, ContextMenu, Dialog, DropdownMenu, HoverCard, MenuItem,
  Popover, TextInput, ToastViewport, Tooltip,
} from 'onyxia/controls'
import { useState } from 'react'

function SaveButton() {
  const toast = Toast.useToastManager()
  return <button type="button" onClick={() => toast.add({ title: 'Preferences saved' })}>Save settings</button>
}

export default function ControlsPresentationsFixture() {
  const [dialog, setDialog] = useState(false)
  const [alert, setAlert] = useState(false)
  const [sheet, setSheet] = useState(false)
  const [lastAction, setLastAction] = useState('No action')

  return (
    <Toast.Provider>
      <main className={styles.controlsFixture}>
        <div className={styles.controlsFixtureStack}>
          <h1>Presentations</h1>
          <Dialog open={dialog} onOpenChange={setDialog} trigger="Open preferences" title="Preferences">
            <TextInput label="Project name" />
          </Dialog>
          <AlertDialog open={alert} onOpenChange={setAlert} trigger="Delete draft" title="Delete this draft?"
            description="This removes the draft from your inbox." confirmLabel="Delete"
            destructive onConfirm={() => setLastAction('Deleted')} />
          <BottomSheet open={sheet} onOpenChange={setSheet} trigger="Open inspector" title="Inspector" snapPoints={[0.4, 0.8]}>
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
          <SaveButton />
        </div>
      </main>
      <ToastViewport />
    </Toast.Provider>
  )
}
