import { useCallback, useLayoutEffect, useRef, useState } from 'react'
import type { SurfaceSize } from 'onyxia/video/surface-layout.js'

export function useSurfaceLayout(measure = true) {
  const viewport = useRef<HTMLDivElement>(null)
  const [frame, setFrame] = useState<SurfaceSize>()
  const [video, setVideo] = useState<SurfaceSize>()
  const onVideoSize = useCallback((width: number, height: number) => {
    if (width > 0 && height > 0) {
      setVideo({ width, height })
    }
  }, [])

  useLayoutEffect(() => {
    const node = viewport.current

    if (!measure || !node || typeof ResizeObserver === 'undefined') {
      return
    }

    const observer = new ResizeObserver(([entry]) => {
      if (!entry) {
        return
      }

      const { width, height } = entry.contentRect

      setFrame(width > 0 && height > 0 ? { width, height } : undefined)
    })

    observer.observe(node)
    return () => observer.disconnect()
  }, [measure])

  return { viewport, frame, video, onVideoSize }
}
