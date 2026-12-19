import type { OctaneNode } from 'octane'

/** Vertical viewport. Reports the vertical content offset in logical pixels. */
export function ScrollView(props: {
  children?: OctaneNode
  height?: number
  onScroll?: (offset: number) => void
}): OctaneNode

/** Non-shrinking row for short text in a ScrollView. */
export function ScrollRow(props: { children?: OctaneNode }): OctaneNode
/** Horizontal drag target that returns to its starting point on release. */
export function Draggable(props: {
  children?: OctaneNode
  onPress?: () => void
  returnDuration?: number
  onDrag?: (x: number) => void
  onReturn?: () => void
}): OctaneNode

/** Render only the visible 52px rows plus overscan on each side. */
export function VirtualList<T>(props: {
  items: readonly T[]
  height: number
  overscan?: number
  itemKey: (item: T, index: number) => string
  renderItem: (item: T, index: number) => OctaneNode
  onScroll?: (offset: number) => void
}): OctaneNode

export function Image(props: {
  src: string
  width: number
  height: number
  alt: string
  onLoad?: () => void
  onError?: () => void
}): OctaneNode

/** A single filled SVG path. Omit the label for decorative icons. */
export function Icon(props: {
  path: string
  viewBox?: string
  size?: number
  color?: string
  label?: string
}): OctaneNode

export type DialogProps = {
  open: boolean
  title: string
  onDismiss: () => void
  children?: OctaneNode
}

export function Overlay(props: DialogProps & { placement?: 'center' | 'bottom' }): OctaneNode
export function Dialog(props: DialogProps): OctaneNode
export function Sheet(props: DialogProps): OctaneNode
