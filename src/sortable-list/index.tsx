import { Gestures, type GestureEvent, useGesture } from 'one/gestures'
import { useValue } from 'one/values'
import {
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'

import {
  arrayMove,
  closestOrderedRow,
  closestRow,
  edgeScrollStep,
  findDestination,
  projectedIndex,
  projectedOffset,
  reorderNeighbors,
  windowIndices,
} from 'onyxia/sortable-list/geometry.js'

/** Settings for pointer edge scrolling in a sortable viewport. */
export interface SortableAutoScrollOptions {
  /** Distance from either viewport edge in CSS pixels. Defaults to 40. */
  edgeSize?: number
  /** Maximum scroll speed in CSS pixels per second. Defaults to 720. */
  maxSpeed?: number
}

/** Connects sorting to a viewport whose scrolling is controlled by another component. */
export interface SortableScrollAdapter {
  /** Reads the current vertical offset in layout pixels. */
  readOffset: () => number
  /** Scrolls immediately to a vertical offset in layout pixels. */
  scrollTo: (offset: number) => void
  /** Reports the height of the full content, including rows outside the window. */
  readContentHeight: () => number
}

/** Configuration for a controlled vertical list. */
export interface SortableListProps<T> {
  /** Items in the order supplied by the caller. */
  items: readonly T[]
  /** Returns a unique, stable string for each item. */
  getId: (item: T) => string
  /** Renders the scroll container. Attach the ref and provide a bounded vertical scrolling area. */
  renderViewport: (
    ref: (node: HTMLElement | null) => void,
    rows: readonly ReactNode[],
    bindings: SortableViewportBindings,
  ) => ReactNode
  /** Row bounds in scroll-content coordinates when the viewport mounts only a window of rows. */
  itemLayouts?: readonly SortableItemLayout[]
  /** Limits the supplied rows, or uses renderRowAt on demand for an external virtual viewport. Requires itemLayouts for sorting outside the mounted window. */
  renderRange?: SortableRenderRange | 'external'
  /** Connects scrolling to an external virtual viewport. The viewport ref still measures its bounds. */
  scrollAdapter?: SortableScrollAdapter
  /** Renders a row. Attach the measurement ref to the outer row and motion to its inner content. */
  renderItem: (item: T, index: number, bindings: SortableRowBindings) => ReactNode
  /** Requests a new controlled order and provides stable IDs for persistence. */
  onReorder: (items: T[], move: SortableReorder) => void
  /** Reports sorting changes for custom feedback, including live announcements. */
  onSortEvent?: (event: SortableEvent<T>) => void
  /** Configure pointer edge scrolling, or pass false to disable it. */
  autoScroll?: false | SortableAutoScrollOptions
  /** Disables sorting and cancels a sort already in progress. */
  disabled?: boolean
  /** Disables sorting controls for an item. Other items can still move past it. */
  isItemDisabled?: (item: T, index: number) => boolean
  /** Determines which final indices an item may move to. Must be pure. */
  canReorder?: (move: Pick<SortableEvent<T>, 'item' | 'from' | 'to'>) => boolean
}

/** Height and vertical offset of a row in the controlled order. */
export interface SortableItemLayout {
  /** Distance in CSS pixels from the viewport’s content origin to the row top. */
  top: number
  /** Full row height in CSS pixels. */
  height: number
}

/** A window of rows in the current controlled order. */
export interface SortableRenderRange {
  /** First index in the window, inclusive. */
  start: number
  /** Last index in the window, exclusive. */
  end: number
}

/** A lifecycle event for a pointer sort, keyboard sort, or move action. Indices are zero-based. */
export interface SortableEvent<T> {
  /** Sorting stage. A move action emits only drop. */
  phase: 'start' | 'move' | 'drop' | 'cancel'
  /** Input that started this sort. */
  input: 'pointer' | 'keyboard' | 'action'
  /** The item as it was when sorting began. */
  item: T
  /** Original item index. */
  from: number
  /** Current destination index, or the last destination on cancellation. */
  to: number
  /** Number of items when sorting began. */
  count: number
}

/** Details of a requested reorder in the controlled list. */
export interface SortableReorder {
  /** Stable ID of the item that moved. */
  id: string
  /** Zero-based index before the move. */
  from: number
  /** Zero-based position in the proposed order. */
  to: number
  /** Input used to request the move. */
  input: SortableEvent<unknown>['input']
  /** ID immediately before the moved item in the proposed order, or null at the start. */
  previousId: string | null
  /** ID immediately after the moved item in the proposed order, or null at the end. */
  nextId: string | null
}

/** Active order preview before a reorder is committed. */
export interface SortablePreview {
  /** Stable ID of the item being sorted. */
  activeId: string
  /** Stable ID of the row selected as the destination. */
  overId: string
  /** Zero-based index at the start of the sort. */
  from: number
  /** Zero-based index the item would occupy if dropped. */
  to: number
  /** Input that started this sort. */
  input: 'pointer' | 'keyboard'
}

/** State and controls passed to the caller-owned viewport renderer. */
export interface SortableViewportBindings {
  /** Current proposed move, or null when the list is idle. */
  preview: SortablePreview | null
  /** Original indices to keep mounted when an external list manages virtualization. */
  retainedIndices: readonly number[]
  /** Renders one row by its index in the controlled order. */
  renderRowAt: (index: number) => ReactNode
  /** Discards an active sort without requesting a reorder. */
  cancel: () => void
  /** Get props for a move button by stable item ID, including an unmounted item. */
  getMoveProps: (id: string, direction: 'up' | 'down') => SortableMoveProps
}

/** Behavior and state to bind to caller-owned row and handle elements. */
export interface SortableRowBindings {
  /** Attach to the outer row, which stays in the list layout during a drag. */
  rowRef: (node: HTMLElement | null) => void
  /** Pass to the One motion prop on the inner row content. */
  motion?: { translateY: ReturnType<typeof useValue<number>> }
  /** Whether this is the row being dragged. */
  isDragging: boolean
  /** Whether closest-center collision currently selects this row. */
  isOver: boolean
  /** Index this row would occupy if dropped now. Keep rendered rows in controlled order. */
  projectedIndex: number
  /** Proposed vertical displacement in CSS pixels. Apply it to inner content, keeping rowRef stationary. */
  layoutOffset: number
  /** Insertion side on the destination row, absent when no order change is proposed. */
  dropPosition?: 'before' | 'after'
  /** Bind these props to an accessible handle and merge the supplied touch-action style. */
  handleProps: SortableHandleProps
  /** Spread onto a named button to move this item to the previous eligible position. */
  moveUpProps: SortableMoveProps
  /** Spread onto a named button to move this item to the next eligible position. */
  moveDownProps: SortableMoveProps
}

/** Props for a caller-owned move button that remains focusable at a boundary. */
export interface SortableMoveProps {
  /** Indicates that the action is unavailable without removing keyboard focus. */
  'aria-disabled': boolean
  /** Requests a reorder immediately when the action is available. */
  onClick: (event: MouseEvent<HTMLElement>) => void
}

/** Gesture and cancellation bindings for a caller-owned handle. */
export interface SortableHandleProps {
  /** Attach to the handle element. */
  ref: ReturnType<typeof useGesture>
  /** Reflect the row's effective disabled state on the handle. */
  disabled: boolean
  /** Preserves touch drag versus scroll arbitration. */
  style: { touchAction: 'auto' | 'none' }
  /** Handles Space, Enter, Escape, ArrowUp, ArrowDown, Home, and End. */
  onKeyDown: (event: KeyboardEvent<HTMLElement>) => void
  /** Keeps a focused handle mounted when renderRange is supplied. */
  onFocus: () => void
  /** Releases retained focus and cancels a keyboard sort when the handle loses focus. */
  onBlur: () => void
}

type Sort<T> = {
  ids: string[]
  id: string
  item: T
  from: number
  to: number
}

type PointerSort<T> = Sort<T> & {
  allowed?: ReadonlySet<number>
  input: 'pointer'
  viewport: HTMLElement
  sourceRow: HTMLElement
  hasHandle: () => boolean
  geometry: RowGeometry
  trailingSpace: number
  grabOffset: number
  pointerY: number
  needsMeasure: boolean
  observer: ResizeObserver
}

type FocusRequest = {
  id: string
  handle: HTMLElement
  before: readonly string[]
  after: readonly string[]
}

type RowGeometry = {
  layouts: SortableItemLayout[]
  centers: number[]
  ordered: boolean
  bottom: number
}

type ActiveSort<T> =
  | PointerSort<T>
  | (Sort<T> & { input: 'keyboard'; allowed?: ReadonlySet<number> })

function sameOrder(ids: readonly string[], expected: readonly string[]) {
  return ids.length === expected.length && ids.every((id, index) => id === expected[index])
}

type RowState<T> = {
  bindings: Omit<SortableRowBindings, 'handleProps'>
  disabled: boolean
  onKeyDown: SortableHandleProps['onKeyDown']
  onFocus: SortableHandleProps['onFocus']
  onBlur: SortableHandleProps['onBlur']
  onStart: (event: GestureEvent, hasHandle: () => boolean) => PointerSort<T> | undefined
  onChange: (sort: PointerSort<T>, event: GestureEvent) => void
  onEnd: (sort: PointerSort<T>, event: GestureEvent, success: boolean) => void
}

// Keep pointer sessions private to the list and its mounted row hooks.
const rowAt = Symbol('sortable row')

/** Shared sorting state for a caller-owned viewport and its mounted rows. */
export interface SortableListState<T> extends Omit<SortableViewportBindings, 'renderRowAt'> {
  /** Attach to the scroll viewport used for measurement. */
  viewportRef: (node: HTMLElement | null) => void
  /** Current items in controlled order. */
  items: readonly T[]
  /** Stable row keys in controlled order. */
  ids: readonly string[]
  /** Original indices to mount, including retained rows. Empty for external virtualization. */
  indices: readonly number[]
  /** @internal */
  [rowAt]: (index: number) => RowState<T>
}

/** Manage controlled reordering, previews, windowing and focus for an app-owned list. */
export function useSortableList<T>({
  items,
  getId,
  itemLayouts,
  renderRange,
  scrollAdapter,
  onReorder,
  onSortEvent,
  autoScroll,
  disabled = false,
  isItemDisabled,
  canReorder,
}: Omit<SortableListProps<T>, 'renderItem' | 'renderViewport'>): SortableListState<T> {
  const ids = items.map(getId)
  const disabledIds = new Set<string>()

  if (isItemDisabled) {
    ids.forEach((id, index) => {
      if (isItemDisabled(items[index] as T, index)) {
        disabledIds.add(id)
      }
    })
  }

  const viewport = useRef<HTMLElement | null>(null)
  const rows = useRef(new Map<string, HTMLElement>())
  const drag = useRef<ActiveSort<T> | null>(null)
  const frame = useRef(0)
  const sortListener = useRef(onSortEvent)
  const scrollOptions = useRef(autoScroll)
  const committedScrollAdapter = useRef(scrollAdapter)
  const committedLayouts = useRef(itemLayouts)
  const blockedFocus = useRef<FocusRequest | null>(null)
  const [focusRequest, setFocusRequest] = useState<FocusRequest | null>(null)
  const translateY = useValue(0)
  const [preview, setPreview] = useState<SortablePreview | null>(null)
  const [previewLayouts, setPreviewLayouts] = useState<readonly SortableItemLayout[]>([])

  const [focusedId, setFocusedId] = useState<string | null>(null)

  function readOffset(view: HTMLElement) {
    return committedScrollAdapter.current?.readOffset() ?? view.scrollTop
  }

  function scrollTo(view: HTMLElement, offset: number) {
    if (committedScrollAdapter.current) {
      committedScrollAdapter.current.scrollTo(offset)
    } else {
      view.scrollTop = offset
    }
  }

  function publishPreview(active: ActiveSort<T>, overId: string) {
    const view = viewport.current
    const geometry =
      active.input === 'pointer'
        ? active.geometry
        : view && measure(view.getBoundingClientRect().top, readOffset(view))

    setPreviewLayouts(geometry ? geometry.layouts : [])
    setPreview({
      activeId: active.id,
      overId,
      from: active.from,
      to: active.to,
      input: active.input,
    })
  }

  function allowedTargets(item: T, from: number) {
    if (!canReorder) {
      return undefined
    }

    const allowed = new Set([from])

    for (let to = 0; to < ids.length; to++) {
      if (to !== from && canReorder({ item, from, to })) {
        allowed.add(to)
      }
    }

    return allowed
  }

  function report(
    active: Sort<T> & { input: SortableEvent<T>['input'] },
    phase: SortableEvent<T>['phase'],
  ) {
    sortListener.current?.({
      phase,
      input: active.input,
      item: active.item,
      from: active.from,
      to: active.to,
      count: active.ids.length,
    })
  }

  function requestReorder(sort: Sort<T> & { input: SortableReorder['input'] }) {
    const { ids, id, from, to, input } = sort

    onReorder(arrayMove(items, from, to), {
      id,
      from,
      to,
      input,
      ...reorderNeighbors(ids, from, to),
    })
  }

  function finishSort(active: ActiveSort<T>, success: boolean) {
    drag.current = null
    if (active.input === 'pointer') {
      active.observer.disconnect()
    }

    cancelAnimationFrame(frame.current)
    translateY.set(0)
    setPreview(null)
    setPreviewLayouts([])
    report(active, success ? 'drop' : 'cancel')
    if (success && active.from !== active.to) {
      requestReorder(active)
    }
  }

  function cancel() {
    if (drag.current) {
      finishSort(drag.current, false)
    }
  }

  function select(active: ActiveSort<T>, to: number) {
    const target = active.ids[to]

    if (target === undefined || to === active.to) {
      return
    }

    active.to = to
    publishPreview(active, target)
    report(active, 'move')
  }

  useLayoutEffect(() => {
    sortListener.current = onSortEvent
    scrollOptions.current = autoScroll
    committedScrollAdapter.current = scrollAdapter

    const layoutChanged = committedLayouts.current !== itemLayouts
    const layoutModeChanged = Boolean(committedLayouts.current) !== Boolean(itemLayouts)

    committedLayouts.current = itemLayouts
    if (focusRequest) {
      const { handle, id, before, after } = focusRequest
      const { activeElement, body } = handle.ownerDocument
      const changed = !sameOrder(ids, before)
      const accepted = changed && sameOrder(ids, after)
      const focusMoved = activeElement && activeElement !== body && activeElement !== handle

      const unavailable = disabled || disabledIds.has(id)

      if (focusMoved || (changed && !accepted) || !body?.contains(handle)) {
        blockedFocus.current = null
        setFocusRequest(null)
      } else if (unavailable) {
        blockedFocus.current = focusRequest
      } else if (accepted || blockedFocus.current === focusRequest) {
        blockedFocus.current = null
        setFocusRequest(null)
        if (rows.current.get(id)?.contains(handle)) {
          revealRow(ids.indexOf(id))
        }

        handle.focus({ preventScroll: true })
      }
    } else {
      blockedFocus.current = null
    }

    const active = drag.current

    if (
      active &&
      (disabled ||
        disabledIds.has(active.id) ||
        (active.input === 'pointer' && (layoutModeChanged || !hasPointerElements(active))) ||
        ids.length !== active.ids.length ||
        ids.some((id, index) => id !== active.ids[index]))
    ) {
      cancel()
    } else if (active) {
      active.allowed = allowedTargets(items[active.from] as T, active.from)
      if (active.allowed && !active.allowed.has(active.to)) {
        select(active, active.from)
      }

      if (active.input === 'pointer' && (layoutChanged || !itemLayouts)) {
        active.needsMeasure = true
      }
    }
  })

  useLayoutEffect(
    () => () => {
      const active = drag.current

      drag.current = null
      if (active?.input === 'pointer') {
        active.observer.disconnect()
      }

      cancelAnimationFrame(frame.current)
    },
    [],
  )

  function measure(top: number, offset: number): RowGeometry | undefined {
    const measured: SortableItemLayout[] = []
    const centers: number[] = []
    let ordered = true
    let previousCenter = -Infinity
    let bottom = 0
    const layouts = committedLayouts.current

    if (layouts && layouts.length !== ids.length) {
      return
    }

    for (const [index, key] of ids.entries()) {
      const layout = layouts?.[index]

      if (layouts && !layout) {
        return
      }

      const rect = layout ? undefined : rows.current.get(key)?.getBoundingClientRect()

      const rowTop = layout?.top ?? (rect ? rect.top - top + offset : undefined)
      const height = layout?.height ?? rect?.height

      if (
        rowTop === undefined ||
        height === undefined ||
        !Number.isFinite(rowTop) ||
        !Number.isFinite(height) ||
        height < 0
      ) {
        return
      }

      const center = rowTop + height / 2

      ordered = ordered && center > previousCenter
      previousCenter = center
      centers.push(center)
      measured.push({ top: rowTop, height })
      bottom = Math.max(bottom, rowTop + height)
    }

    return { layouts: measured, centers, ordered, bottom }
  }

  function refresh(active: PointerSort<T>, top: number, offset: number) {
    if (!active.needsMeasure) {
      return true
    }

    const geometry = measure(top, offset)

    if (!geometry) {
      cancel()
      return false
    }

    active.needsMeasure = false
    if (
      geometry.layouts.some(({ top, height }, index) => {
        const previous = active.geometry.layouts[index]

        return !previous || top !== previous.top || height !== previous.height
      })
    ) {
      active.geometry = geometry
      setPreviewLayouts(geometry.layouts)
    }

    return true
  }

  function update(active: PointerSort<T>, top: number, offset: number) {
    const center = active.geometry.centers[active.from]

    if (center === undefined) {
      return
    }

    const y = active.pointerY + active.grabOffset - top + offset

    translateY.set(y - center)

    const { centers, ordered } = active.geometry
    const to =
      ordered && !active.allowed
        ? closestOrderedRow(centers, active.from, y)
        : closestRow(centers, active.from, y, active.allowed)

    select(active, to)
  }

  function hasPointerElements(active: PointerSort<T>) {
    return (
      active.hasHandle() &&
      viewport.current === active.viewport &&
      rows.current.get(active.id) === active.sourceRow
    )
  }

  function start(id: string, item: T, event: GestureEvent, hasHandle: () => boolean) {
    const view = viewport.current

    if (
      disabled ||
      disabledIds.has(id) ||
      drag.current ||
      !view ||
      (!committedLayouts.current && rows.current.size !== ids.length)
    ) {
      return
    }

    const from = ids.indexOf(id)
    const sourceRow = rows.current.get(id)

    if (from < 0 || !sourceRow) {
      return
    }

    const bounds = view.getBoundingClientRect()
    const offset = readOffset(view)
    const geometry = measure(bounds.top, offset)
    const center = geometry?.centers[from]

    if (!geometry || center === undefined) {
      return
    }

    const contentHeight = committedScrollAdapter.current?.readContentHeight() ?? view.scrollHeight

    const observer = new ResizeObserver(() => {
      active.needsMeasure = true
    })

    const active: PointerSort<T> = {
      input: 'pointer',
      viewport: view,
      sourceRow,
      hasHandle,
      allowed: allowedTargets(item, from),
      item,
      ids,
      id,
      from,
      to: from,
      geometry,
      trailingSpace:
        contentHeight > view.clientHeight ? Math.max(0, contentHeight - geometry.bottom) : 0,
      grabOffset: center + bounds.top - offset + event.translation.y - event.windowY,
      pointerY: event.windowY,
      needsMeasure: false,
      observer,
    }

    observer.observe(view)
    if (!committedLayouts.current) {
      for (const row of rows.current.values()) {
        observer.observe(row)
      }
    }

    drag.current = active
    publishPreview(active, id)
    report(active, 'start')
    update(active, bounds.top, offset)

    let previousTime: number | undefined
    let remainder = 0
    function tick(time: number) {
      if (drag.current !== active) {
        return
      }

      if (!hasPointerElements(active)) {
        cancel()
        return
      }

      const view = active.viewport
      const bounds = view.getBoundingClientRect()
      const offset = readOffset(view)

      if (!refresh(active, bounds.top, offset)) {
        return
      }

      // The translated preview may extend scrollHeight past the real rows.
      const max = Math.max(0, active.geometry.bottom + active.trailingSpace - view.clientHeight)

      const options = scrollOptions.current

      if (options === false) {
        remainder = 0
      } else {
        const edgeSize = options?.edgeSize ?? 40
        const maxSpeed = options?.maxSpeed ?? 720
        const step = edgeScrollStep(
          active.pointerY - bounds.top,
          bounds.height,
          offset,
          max,
          time - (previousTime ?? time),
          remainder,
          Number.isFinite(edgeSize) ? edgeSize : 40,
          Number.isFinite(maxSpeed) ? maxSpeed : 720,
        )

        remainder = step.remainder
        if (step.next !== offset) {
          scrollTo(view, step.next)
        }
      }

      previousTime = time
      update(active, bounds.top, readOffset(view))
      if (drag.current === active) {
        frame.current = requestAnimationFrame(tick)
      }
    }

    if (drag.current === active) {
      frame.current = requestAnimationFrame(tick)
    }

    return active
  }

  function move(active: PointerSort<T>, event: GestureEvent) {
    if (drag.current !== active) {
      return
    }

    if (!hasPointerElements(active)) {
      cancel()
      return
    }

    const view = active.viewport
    const top = view.getBoundingClientRect().top
    const offset = readOffset(view)

    active.pointerY = event.windowY
    if (!refresh(active, top, offset)) {
      return
    }

    update(active, top, offset)
  }

  function finish(active: PointerSort<T>, event: GestureEvent, success: boolean) {
    if (drag.current !== active) {
      return
    }

    if (success) {
      move(active, event)
    }

    if (drag.current === active) {
      finishSort(active, success)
    }
  }

  function preserveFocus(sort: Sort<T>, handle: HTMLElement) {
    blockedFocus.current = null
    setFocusRequest({
      id: sort.id,
      handle,
      before: sort.ids,
      after: arrayMove(sort.ids, sort.from, sort.to),
    })
  }

  function moveProps(id: string, item: T, from: number, direction: -1 | 1): SortableMoveProps {
    const to =
      disabled || disabledIds.has(id)
        ? undefined
        : findDestination(
            from + direction,
            direction,
            ids.length,
            (to) => canReorder?.({ item, from, to }) ?? true,
          )

    return {
      'aria-disabled': to === undefined || preview !== null,
      onClick(event) {
        if (to === undefined || drag.current || event.defaultPrevented) {
          return
        }

        const sort = { id, item, ids, from, to, input: 'action' as const }

        if (event.currentTarget.ownerDocument.activeElement === event.currentTarget) {
          preserveFocus(sort, event.currentTarget)
        } else {
          setFocusRequest(null)
        }

        report(sort, 'drop')
        requestReorder(sort)
      },
    }
  }

  function getMoveProps(id: string, direction: 'up' | 'down'): SortableMoveProps {
    const index = ids.indexOf(id)

    if (index < 0) {
      return { 'aria-disabled': true, onClick: () => {} }
    }

    return moveProps(id, items[index] as T, index, direction === 'up' ? -1 : 1)
  }

  function revealRow(index: number) {
    const view = viewport.current
    const rowId = ids[index]
    const row = rowId === undefined ? undefined : rows.current.get(rowId)

    if (view) {
      const layout = committedLayouts.current?.[index]

      const offset = readOffset(view)

      if (layout) {
        if (layout.top < offset) {
          scrollTo(view, layout.top)
        } else if (layout.top + layout.height > offset + view.clientHeight) {
          scrollTo(view, layout.top + layout.height - view.clientHeight)
        }
      } else if (row) {
        const bounds = view.getBoundingClientRect()
        const rect = row.getBoundingClientRect()

        if (rect.top < bounds.top) {
          scrollTo(view, offset + rect.top - bounds.top)
        } else if (rect.bottom > bounds.bottom) {
          scrollTo(view, offset + rect.bottom - bounds.bottom)
        }
      }
    }
  }

  function keyDown(id: string, item: T, event: KeyboardEvent<HTMLElement>) {
    const active = drag.current

    if (
      disabled ||
      disabledIds.has(id) ||
      event.defaultPrevented ||
      event.altKey ||
      event.ctrlKey ||
      event.metaKey
    ) {
      return
    }

    if (event.key === 'Escape' && active?.id === id) {
      event.preventDefault()
      if (active.input === 'keyboard') {
        revealRow(active.from)
      }

      cancel()
      return
    }

    if (active && (active.input !== 'keyboard' || active.id !== id)) {
      return
    }

    if (event.key === ' ' || event.key === 'Enter') {
      event.preventDefault()
      if (event.repeat) {
        return
      }

      if (active) {
        if (active.from !== active.to) {
          preserveFocus(active, event.currentTarget)
        }

        finishSort(active, true)
        return
      }

      setFocusRequest(null)

      const from = ids.indexOf(id)

      if (from < 0) {
        return
      }

      const next: ActiveSort<T> = {
        input: 'keyboard',
        allowed: allowedTargets(item, from),
        ids,
        id,
        item,
        from,
        to: from,
      }

      drag.current = next
      publishPreview(next, id)
      report(next, 'start')
      return
    }

    if (!active) {
      return
    }

    let candidate: number
    let direction: -1 | 1

    switch (event.key) {
      case 'ArrowUp':
        candidate = active.to - 1
        direction = -1
        break
      case 'ArrowDown':
        candidate = active.to + 1
        direction = 1
        break
      case 'Home':
        candidate = 0
        direction = 1
        break
      case 'End':
        candidate = ids.length - 1
        direction = -1
        break
      default:
        return
    }

    event.preventDefault()

    const to = findDestination(
      candidate,
      direction,
      ids.length,
      (index) => active.allowed?.has(index) ?? true,
    )

    if (to === undefined) {
      return
    }

    select(active, to)
    revealRow(to)
  }

  function getRow(index: number): RowState<T> {
    if (!Number.isInteger(index) || index < 0 || index >= items.length) {
      throw new RangeError('Sortable row index is outside the list')
    }

    const item = items[index] as T
    const id = ids[index] as string
    const isDragging = preview?.activeId === id
    const isOver = preview?.overId === id

    return {
      disabled: disabled || disabledIds.has(id),
      onStart: (event, hasHandle) => start(id, item, event, hasHandle),
      onChange: move,
      onEnd: finish,
      onKeyDown: (event) => keyDown(id, item, event),
      onFocus: () => {
        if ((renderRange || scrollAdapter) && itemLayouts) {
          setFocusedId(id)
        }
      },
      onBlur: () => {
        if ((renderRange || scrollAdapter) && itemLayouts) {
          setFocusedId((current) => (current === id ? null : current))
        }

        if (drag.current?.input === 'keyboard' && drag.current.id === id) {
          cancel()
        }
      },
      bindings: {
        rowRef: (node) => {
          if (node) {
            rows.current.set(id, node)
          } else {
            rows.current.delete(id)
          }
        },
        motion: isDragging && preview?.input === 'pointer' ? { translateY } : undefined,
        isDragging,
        isOver,
        projectedIndex: preview ? projectedIndex(index, preview.from, preview.to) : index,
        layoutOffset:
          preview && !(isDragging && preview.input === 'pointer')
            ? projectedOffset(previewLayouts, index, preview.from, preview.to)
            : 0,
        dropPosition:
          isOver && preview && preview.from !== preview.to
            ? preview.from < preview.to
              ? 'after'
              : 'before'
            : undefined,
        moveUpProps: moveProps(id, item, index, -1),
        moveDownProps: moveProps(id, item, index, 1),
      },
    }
  }

  const retained = [
    preview?.from,
    focusedId === null ? undefined : ids.indexOf(focusedId),
    focusRequest ? ids.indexOf(focusRequest.id) : undefined,
  ]

  const indices =
    renderRange === 'external'
      ? []
      : itemLayouts && renderRange
        ? windowIndices(ids.length, renderRange.start, renderRange.end, ...retained)
        : items.map((_, index) => index)

  const retainedIndices = windowIndices(ids.length, 0, 0, ...retained)
  const viewportRef = useCallback((node: HTMLElement | null) => {
    viewport.current = node
  }, [])

  return {
    items,
    ids,
    indices,
    viewportRef,
    preview,
    retainedIndices,
    cancel,
    getMoveProps,
    [rowAt]: getRow,
  }
}

/** Bind one mounted row by its original index. Call inside a component keyed by stable item ID. */
export function useSortableRow<T>(list: SortableListState<T>, index: number): SortableRowBindings {
  const { bindings, disabled, onKeyDown, onFocus, onBlur, onStart, onChange, onEnd } =
    list[rowAt](index)

  const handleMount = useRef<symbol | null>(null)
  const pointer = useRef<PointerSort<T> | undefined>(undefined)
  const gestureRef = useGesture(
    disabled
      ? undefined
      : Gestures.pan({
          activeOffsetY: [-6, 6],
          maxPointers: 1,
          onStart(event) {
            const mount = handleMount.current

            if (mount) {
              pointer.current = onStart(event, () => handleMount.current === mount)
            }
          },
          onChange(event) {
            if (pointer.current) {
              onChange(pointer.current, event)
            }
          },
          onFinalize(event, success) {
            const sort = pointer.current

            pointer.current = undefined
            if (sort) {
              onEnd(sort, event, success)
            }
          },
        }),
  )

  const ref = useCallback(
    (target: unknown) => {
      if (target === null) {
        handleMount.current = null
        gestureRef(null)
        return
      }

      const mount = Symbol()

      handleMount.current = mount

      const cleanup = gestureRef(target)

      return () => {
        if (handleMount.current === mount) {
          handleMount.current = null
        }

        cleanup?.()
      }
    },
    [gestureRef],
  )

  return {
    ...bindings,
    handleProps: {
      ref,
      disabled,
      style: { touchAction: disabled ? 'auto' : 'none' },
      onKeyDown,
      onFocus,
      onBlur,
    },
  }
}

function SortableRow<T>({
  list,
  index,
  renderItem,
}: {
  list: SortableListState<T>
  index: number
  renderItem: SortableListProps<T>['renderItem']
}) {
  const bindings = useSortableRow(list, index)

  return renderItem(list.items[index] as T, index, bindings)
}

/**
 * Provides controlled vertical sorting, drag handles, and edge auto-scroll through render callbacks.
 *
 * @featured
 */
export function SortableList<T>(props: SortableListProps<T>) {
  const list = useSortableList(props)
  const { preview, retainedIndices, cancel, getMoveProps } = list
  function renderRowAt(index: number) {
    if (!Number.isInteger(index) || index < 0 || index >= list.items.length) {
      return null
    }

    return (
      <SortableRow key={list.ids[index]} list={list} index={index} renderItem={props.renderItem} />
    )
  }

  return props.renderViewport(list.viewportRef, list.indices.map(renderRowAt), {
    preview,
    retainedIndices,
    renderRowAt,
    cancel,
    getMoveProps,
  })
}
