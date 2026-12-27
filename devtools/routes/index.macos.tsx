import Viewer from '@onyxia-js/devtools/ui/macos'
import { GalleryButton } from '../components/GalleryButton'

export default function Desktop() {
  return (
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
      <div style={{ flex: 1, minHeight: 0 }}>
        <Viewer />
      </div>
      <GalleryButton />
    </div>
  )
}
