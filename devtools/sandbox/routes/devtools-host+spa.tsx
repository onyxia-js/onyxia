import { WorkspaceInputs } from '../components/WorkspaceInputs'
import { Fragment, useState } from 'react'
import { preview } from '@onyxia-js/devtools/preview'
import { PreviewWindow } from '@onyxia-js/devtools/preview/window'
import { GalleryCatalog } from '../../components/GalleryCatalog'

const sample = preview(({ size }: { size: string }) => <span>{`Size ${size}`}</span>, {
  size: ['small', 'medium', 'large'],
})

const entries = ['Removed', 'Working'].map((name) => ({
  id: name,
  group: 'Samples',
  groupId: 'samples',
  name,
  exportName: name,
  source: 'components/' + name + '.preview.tsx',
  line: 1,
  load: async () => ({ Working: sample({ size: 'medium' }) }),
}))

// Exercise host callbacks with inert destinations. one/test supplies the HTTP responses.
export default function HostFixture() {
  const [screen, setScreen] = useState('')
  const [receipt, setReceipt] = useState('')
  const [pinned, setPinned] = useState(false)

  if (screen === 'catalog') {
    return (
      <>
        <output data-testid="receipt">{receipt}</output>
        <GalleryCatalog
          host="https://gallery.invalid"
          save={async (name, bytes) => {
            setReceipt(name + ' ' + Array.from(bytes).join(','))
            return receipt ? 'saved' : 'cancelled'
          }}
        />
      </>
    )
  }

  if (screen) {
    return (
      <>
        <WorkspaceInputs />
        <output data-testid="window-level">{pinned ? 'floating' : 'normal'}</output>
        <PreviewWindow
          onKeepOnTopChange={setPinned}
          previews={screen === 'empty' ? [] : entries}
          Setup={Fragment}
          endpoint="https://preview.invalid"
        />
      </>
    )
  }

  return (
    <main>
      <button onClick={() => setScreen('catalog')}>Catalog</button>
      <button onClick={() => setScreen('empty')}>Empty previews</button>
      <button onClick={() => setScreen('examples')}>Examples</button>
    </main>
  )
}
