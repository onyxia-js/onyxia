import '../components/Home.module.css'
import { Head, Slot, usePathname } from 'one'

const titles: Record<string, string> = {
  '/controls': 'Controls',
  '/pandacss': 'Panda CSS controls',
  '/controls-presentations': 'Presentation controls',
  '/blocking-image': 'Blocking image example',
  '/devtools-api': 'DevTools API example',
  '/image-crop': 'Image crop example',
  '/sortable-list': 'Sortable list example',
  '/sortable-windowed': 'Windowed sortable list example',
  '/smooth-corners': 'Smooth Corners',
  '/richtext': 'Rich text',
  '/files-input': 'Controlled file input',
  '/files-drop': 'Attach browser files',
  '/files': 'File attachments',
  '/charts': 'Bar charts',
  '/chart-series': 'Grouped and stacked bar charts',
  '/chart-plots': 'Line, area, scatter, and pie charts',
  '/chart-interaction': 'Responsive chart interaction',
}

export default function Layout() {
  const pathname = usePathname()

  const title = titles[pathname] ?? 'DevTools'

  return (
    <>
      <Head>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <title>{title}</title>
      </Head>
      <Slot />
    </>
  )
}
