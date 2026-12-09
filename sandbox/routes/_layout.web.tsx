import '../components/Home.css'
import { Head, Slot, usePathname } from 'one'

const titles: Record<string, string> = {
  '/controls': 'Controls',
  '/controls-presentations': 'Presentation controls',
  '/blocking-image': 'Blocking image example',
  '/devtools-api': 'DevTools API example',
  '/image-crop': 'Image crop example',
  '/sortable-list': 'Sortable list example',
  '/smooth-corners': 'Smooth Corners',
  '/richtext': 'Rich text',
  '/files': 'File attachments',
}

export default function Layout() {
  const pathname = usePathname()

  const title = titles[pathname] ?? 'DevTools'

  return (
    <>
      <Head>
        <title>{title}</title>
      </Head>
      <Slot />
    </>
  )
}
