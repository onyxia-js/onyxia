import { useCommand } from 'one'
import { openWindow, useWindow } from 'one/desktop'
import { useEffect } from 'react'

let focusGallery: (() => Promise<unknown>) | undefined
let opening = false

async function showGallery() {
  if (focusGallery) {
    await focusGallery()
  } else if (!opening) {
    opening = true
    try {
      await openWindow('gallery', {}, { presentation: 'window' })
    } finally {
      opening = false
    }
  }
}

export function useGalleryWindow() {
  const { focus } = useWindow()

  useEffect(() => {
    focusGallery = focus
    return () => {
      if (focusGallery === focus) {
        focusGallery = undefined
      }
    }
  }, [focus])
}

export function GalleryButton() {
  useCommand('gallery', showGallery)
  return (
    <button onClick={showGallery} style={{ padding: 8 }}>
      Open Gallery
    </button>
  )
}
