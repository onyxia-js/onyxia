import { useSnapshot } from 'onyxia/valtio'
import { Lightbox, useLightbox } from 'onyxia/lightbox'
import { VideoControls, type VideoController } from 'onyxia/video'
import video from '../public/video/clip.mp4'
const photo = 'data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 width=%22640%22 height=%22400%22%3E%3Crect width=%22640%22 height=%22400%22 fill=%22blue%22/%3E%3C/svg%3E'

const media = [
  { src: photo, alt: 'Color grid', width: 640, height: 400, caption: 'First photo' },
  { src: photo, alt: 'Second color grid', width: 640, height: 400, caption: 'Second photo' },
  { src: video, alt: 'Sample video', type: 'video' as const, poster: photo },
]

export default function LightboxExample() {
  const gallery = useLightbox({ media })
  return (
    <main style={{ paddingTop: 'env(safe-area-inset-top)' }}>
      <h1>Lightbox</h1>
      <button type="button" {...gallery.getTriggerProps(0)}>Open photos</button>
      <button type="button" {...gallery.getTriggerProps(1)}>Open second photo</button>
      <Lightbox media={media} open={gallery.isOpen} onOpenChange={gallery.setOpen} index={gallery.index} onIndexChange={gallery.goTo} getTrigger={gallery.getTrigger} renderVideoControls={(player) => <><VideoControls player={player} /><Progress player={player} /></>} showThumbnails />
    </main>
  )
}


function Progress({ player }: { player: VideoController }) {
  const { position } = useSnapshot(player.state$)
  return <button data-testid="video-progress">{Math.floor(position)}</button>
}
