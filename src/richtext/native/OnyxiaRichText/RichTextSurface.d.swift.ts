import type { ComponentType } from 'react'
import type { InlineStyle } from 'one/style'

export declare const OnyxiaRichTextSurface: ComponentType<{
  style?: InlineStyle
  html: string
  command: string
  onMessage(message: string): void
  onFailure(message: string): void
}>
