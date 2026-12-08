import '../components/Home.css'
import { Head, Slot, usePathname } from 'one'

export default function Layout() {
  const pathname = usePathname()

  const title = pathname === '/smooth-corners'
    ? 'Smooth Corners'
    : pathname === '/devtools-api' ? 'DevTools API example' : 'DevTools'

  return (
    <>
      <Head>
        <title>{title}</title>
      </Head>
      <Slot />
    </>
  )
}
