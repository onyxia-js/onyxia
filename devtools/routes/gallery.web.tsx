import styles from '../components/galleryWeb.module.css'

export default function Gallery() {
  return (
    <main className={styles.page}>
      <section className={styles.guide}>
        <h1>Gallery</h1>
        <p>Browse and export screenshots and videos in the DevTools desktop app.</p>
        <ol>
          <li>
            In your app directory, run <code>onyxia-gallery serve</code>.
          </li>
          <li>
            In desktop DevTools, choose <strong>Window → Gallery</strong>.
          </li>
        </ol>
        <a href="/">Back to the DevTools preview</a>
      </section>
    </main>
  )
}
