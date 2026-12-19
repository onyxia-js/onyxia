import type { OctaneNode } from 'octane'

/** Vertical viewport. Reports the vertical content offset in logical pixels. */
export function ScrollView(props: {
  children?: OctaneNode
  onScroll?: (offset: number) => void
}): OctaneNode

/** Non-shrinking row for short text in a ScrollView. */
export function ScrollRow(props: { children?: OctaneNode }): OctaneNode
/** Horizontal drag target that returns to its starting point on release. */
export function Draggable(props: {
  children?: OctaneNode
  onDrag?: (x: number) => void
  onReturn?: () => void
}): OctaneNode
