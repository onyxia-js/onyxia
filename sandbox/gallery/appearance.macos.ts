import { useWindow } from 'one/desktop'
import { useLayoutEffect } from 'react'

export function useGalleryAppearance(scheme: 'light' | 'dark') {
  const { setAppearance } = useWindow()
  useLayoutEffect(() => setAppearance(scheme), [scheme, setAppearance])
}
