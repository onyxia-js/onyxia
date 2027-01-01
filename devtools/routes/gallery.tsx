import { saveAs } from 'onyxia/files'
import { useGalleryWindow } from '../components/GalleryButton'
import { GalleryCatalog } from '../components/GalleryCatalog'

export default function Gallery() {
  useGalleryWindow()
  return <GalleryCatalog host="http://127.0.0.1:47831" save={saveAs} />
}
