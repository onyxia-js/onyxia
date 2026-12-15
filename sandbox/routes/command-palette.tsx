import { CommandPalette } from 'onyxia/app-commands/palette'
import { useState } from 'react'

export default function CommandPaletteFixture() {
  const [shortcuts, setShortcuts] = useState<Record<string, string | null>>({})
  const [action, setAction] = useState('No command')

  return (
    <main>
      <CommandPalette
        shortcut="mod+k"
        shortcuts={shortcuts}
        onShortcutsChange={setShortcuts}
        commands={[
          { value: 'create', label: 'Create draft', run: () => setAction('Draft created') },
          {
            value: 'settings',
            shortcut: 'mod+,',
            label: 'Open settings',
            keywords: ['preferences'],
            run: () => setAction('Settings opened'),
          },
        ]}
      />
      <output data-testid="command-result">{action}</output>
    </main>
  )
}
