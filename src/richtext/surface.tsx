import { useEffect } from 'react'

export type SurfaceProps = {
  html: string
  receive(message: string): void
  fail(message: string): void
  attach(send: ((script: string) => void) | null): void
}

export default function UnavailableSurface({ fail }: SurfaceProps) {
  useEffect(() => {
    fail('Rich-text editing is unavailable on this One host.')
  }, [fail])

  return null
}
