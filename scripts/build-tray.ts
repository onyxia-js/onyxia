import { cp } from 'node:fs/promises'

await cp('src/tray/native', 'dist/tray/native', { recursive: true })
await cp('src/tray/backend.macos.ts', 'dist/tray/backend.macos.ts')
