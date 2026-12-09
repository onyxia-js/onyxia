import { Link } from 'one'
import { DevtoolsPreview } from 'onyxia/devtools/ui'

export default function SandboxHome() {
  return (
    <>
      <div
        style={{
          padding: 12,
          paddingTop: 'calc(12px + env(safe-area-inset-top))',
        }}
      >
        <Link href="/iroh-transfer">File Transfer</Link>
      </div>
      <DevtoolsPreview />
    </>
  )
}
