import '../components/Home.css'
import { Head, Slot, usePathname } from 'one'

export default function Layout() {
  const pathname = usePathname()

  return (
    <>
      <Head>
        <title>{pathname === '/smooth-corners' ? 'Smooth Corners' : 'DevTools'}</title>
      </Head>
      <Slot />
    </>
  )
}
