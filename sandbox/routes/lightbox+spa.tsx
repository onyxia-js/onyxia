import { Lightbox, useLightbox } from 'onyxia/lightbox'
import ridge from '../assets/lightbox/ridge.jpg'
import valley from '../assets/lightbox/valley.jpg'
import clip from '../public/video/clip.mp4'
import poster from '../public/video/poster.png'
import styles from './lightbox.module.css'

const media = [
  { src: ridge, alt: 'Mountain ridge', width: 1440, height: 960 },
  { src: valley, alt: 'Open landscape', width: 1200, height: 800 },
  { src: clip, alt: 'Sample film', poster, type: 'video' as const },
]

// Outline paths from Tabler Icons (MIT).
const paths = {
  close: 'M18 6l-12 12 M6 6l12 12',
  previous: 'M15 6l-6 6l6 6',
  next: 'M9 6l6 6l-6 6',
  zoomIn: 'M10 7v6 M7 10h6 M21 21l-6 -6 M3 10a7 7 0 1 0 14 0a7 7 0 1 0 -14 0',
  zoomOut: 'M7 10h6 M21 21l-6 -6 M3 10a7 7 0 1 0 14 0a7 7 0 1 0 -14 0',
  play: 'M7 4v16l13 -8z',
}

function Icon({ name }: { name: keyof typeof paths }) {
  return (
    <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
      <path d={paths[name]} />
    </svg>
  )
}

export default function LightboxExample() {
  const gallery = useLightbox({ media })

  return (
    <main className={styles.page}>
      <div className={styles.gallery}>
        <header className={styles.header}>
          <span>Onyxia / Sandbox</span>
          <span>2 photos · 1 video</span>
        </header>
        <h1 className={styles.title}>Lightbox</h1>
        <div className={styles.tiles}>
          {media.map((item, index) => (
            <button type="button" key={item.src} className={index === 0 ? styles.lead : styles.tile} {...gallery.getTriggerProps(index)}>
              <img className={styles.preview} src={item.poster ?? item.src} alt="" />
              <span className={styles.tileLabel}>
                {item.type === 'video' && <Icon name="play" />}
                {item.alt}
              </span>
            </button>
          ))}
        </div>
      </div>
      <Lightbox
        media={media}
        open={gallery.isOpen}
        onOpenChange={gallery.setOpen}
        index={gallery.index}
        onIndexChange={gallery.goTo}
        getTrigger={gallery.getTrigger}
        showThumbnails
        classNames={{ backdrop: styles.backdrop, toolbar: styles.toolbar, thumbnailIndicator: styles.indicator }}
        renderControls={({ index, count, zoomed, previous, next, close, zoomIn, zoomOut }) => (
          <div className={styles.controls}>
            <div className={styles.selection} aria-live="polite">
              <strong>{media[index]?.alt}</strong>
              <span>{index + 1} / {count}</span>
            </div>
            <div className={styles.actions}>
              <button type="button" className={styles.action} aria-label="Previous" disabled={index === 0} onClick={previous}><Icon name="previous" /></button>
              <button type="button" className={styles.action} aria-label="Next" disabled={index === count - 1} onClick={next}><Icon name="next" /></button>
              <button type="button" className={styles.action} aria-label="Zoom out" disabled={!zoomed} onClick={zoomOut}><Icon name="zoomOut" /></button>
              <button type="button" className={styles.action} aria-label="Zoom in" disabled={media[index]?.type === 'video'} onClick={zoomIn}><Icon name="zoomIn" /></button>
              <button type="button" className={styles.action} aria-label="Close" onClick={close}><Icon name="close" /></button>
            </div>
          </div>
        )}
      />
    </main>
  )
}
