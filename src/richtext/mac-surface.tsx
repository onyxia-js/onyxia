import { useEffect, useState } from 'react'
import * as swift from './native/OnyxiaRichText/RichTextSurface.swift'
import type { SurfaceProps } from './surface.tsx'

export default function MacSurface({
  html,
  receive,
  fail,
  attach,
}: SurfaceProps) {
  const [command, setCommand] = useState('')
  const View = Reflect.get(
    swift,
    'OnyxiaRichTextSurface',
  ) as typeof swift.OnyxiaRichTextSurface

  useEffect(() => {
    attach(setCommand)
    return () => attach(null)
  }, [attach])

  return (
    <View
      style={{ width: '100%', height: '100%' }}
      html={html}
      command={command}
      onMessage={receive}
      onFailure={fail}
    />
  )
}
