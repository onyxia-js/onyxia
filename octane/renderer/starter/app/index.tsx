import { useState } from 'octane'
import { Switch } from '@onyxia-js/octane/controls'
import { Link } from '@onyxia-js/octane/router'

export default function Home() {
  const [enabled, setEnabled] = useState(false)

  return (
    <div>
      <Switch label="Alerts" checked={enabled} onCheckedChange={setEnabled} />
      <Link href="/next">Next</Link>
    </div>
  )
}
