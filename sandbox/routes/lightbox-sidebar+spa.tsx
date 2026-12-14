import { Lightbox } from 'onyxia/lightbox'
import ridge from '../assets/lightbox/ridge.jpg'
import valley from '../assets/lightbox/valley.jpg'
import styles from './lightbox-sidebar.module.css'

const photos = [
  { src: ridge, alt: 'Mountain ridge', width: 1440, height: 960 },
  { src: valley, alt: 'Open landscape', width: 1200, height: 800 },
  { src: '', alt: 'Unavailable photo' },
]

export default function SidebarGallery() {
  return (
    <main>
      <Lightbox.Root media={photos} unstyled>
        <Lightbox.Trigger index={0} render={(props) => <button {...props} />}>
          Browse photos
        </Lightbox.Trigger>
        <Lightbox.Backdrop className={styles.backdrop} />
        <Lightbox.Content aria-label="Landscape gallery" className={styles.content}>
          <div className={styles.layout}>
            <Lightbox.Viewport className={styles.viewport}>
              <Lightbox.Media />
            </Lightbox.Viewport>
            <aside className={styles.sidebar}>
              <Lightbox.Toolbar className={styles.toolbar}>
                {({ index, count }) => <span>{index + 1} / {count}</span>}
              </Lightbox.Toolbar>
              <Lightbox.Close>Close</Lightbox.Close>
              <Lightbox.Thumbnails
                orientation="vertical"
                renderThumbnail={(item) => <span>{item.alt}</span>}
                renderButton={(props) => <button {...props} type="button" />}
              />
            </aside>
          </div>
        </Lightbox.Content>
      </Lightbox.Root>
    </main>
  )
}
