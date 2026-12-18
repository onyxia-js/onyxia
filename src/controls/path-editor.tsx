import { cx } from 'onyxia/cx/index.js'
import { useState, useRef, useLayoutEffect, type PointerEvent, type KeyboardEvent } from 'react'
import { proxy, readonly, useSnapshot, type Snapshot } from 'onyxia/valtio/index.js'
import styles from './controls.module.css'

/** Open SVG path with a single absolute move and cubic segments. */
export type PathEditorProps = {
  /** Additional classes for individual parts. */
  classNames?: Partial<
    Record<
      'root' | 'label' | 'draw' | 'surface' | 'graph' | 'guide' | 'curve' | 'anchor' | 'tangent',
      string
    >
  >

  /** Accessible name. */
  label: string
  /** Controlled SVG path data. */
  value?: string
  /** Initial SVG path data. */
  defaultValue?: string
  /** Width of the drawing coordinates. */
  width?: number
  /** Height of the drawing coordinates. */
  height?: number
  /** Receives a committed SVG path. */
  onValueChange?: (path: string) => void
  /** Prevent editing. */
  disabled?: boolean
  /** Root class. */
  className?: string
  /** Artwork to display under the editing surface. */
  children?: React.ReactNode
}

type Point = { x: number; y: number }
function parse(d: string) {
  const num = '[+-]?(?:[0-9]+(?:[.][0-9]*)?|[.][0-9]+)(?:[eE][+-]?[0-9]+)?'
  const pair = num + '(?:\\s*,\\s*|\\s+)' + num
  const segment = pair + '(?:[\\s,]+' + pair + '){2}'

  if (
    !new RegExp(
      '^\\s*M\\s*' +
        pair +
        '\\s*C\\s*' +
        segment +
        '(?:(?:\\s*C\\s*|[\\s,]+)' +
        segment +
        ')*\\s*$',
    ).test(d)
  ) {
    return
  }

  const numbers = d.match(new RegExp(num, 'g'))!.map(Number)

  if (!numbers.every(Number.isFinite)) {
    return
  }

  const points: Point[] = []

  for (let i = 0; i < numbers.length; i += 2) {
    points.push({ x: numbers[i], y: numbers[i + 1] })
  }

  return points
}

function encode(points: readonly Point[]) {
  return points
    .map(
      ({ x, y }, i) =>
        (i === 0 ? 'M ' : i % 3 === 1 ? 'C ' : '') +
        Number(x.toFixed(3)) +
        ' ' +
        Number(y.toFixed(3)),
    )
    .join(' ')
}

function mix(a: Point, b: Point, t: number) {
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }
}

function split(p: Point[], i: number, t: number) {
  const a = mix(p[i], p[i + 1], t),
    b = mix(p[i + 1], p[i + 2], t),
    c = mix(p[i + 2], p[i + 3], t)

  const left = mix(a, b, t),
    right = mix(b, c, t)

  return [a, left, mix(left, right, t), right, c]
}

function distance(a: Point, b: Point) {
  return Math.hypot(a.x - b.x, a.y - b.y)
}

// Convert a sampled stroke to cubic segments with shared tangents.
function fit(samples: Point[]) {
  const p = [samples[0]]

  for (let i = 1; i < samples.length; i++) {
    const a = samples[i - 2] ?? samples[i - 1],
      b = samples[i - 1],
      c = samples[i],
      d = samples[i + 1] ?? c

    p.push(
      { x: b.x + (c.x - a.x) / 6, y: b.y + (c.y - a.y) / 6 },
      { x: c.x - (d.x - b.x) / 6, y: c.y - (d.y - b.y) / 6 },
      c,
    )
  }

  return p
}

function movePoint(points: Point[], i: number, next: Point, independent: boolean) {
  const p = points.slice(),
    old = p[i]

  p[i] = next
  if (i % 3 === 0) {
    for (const j of [i - 1, i + 1]) {
      if (p[j]) {
        p[j] = { x: p[j].x + next.x - old.x, y: p[j].y + next.y - old.y }
      }
    }
  } else if (!independent) {
    const center = i % 3 === 1 ? i - 1 : i + 1
    const j = 2 * center - i

    if (p[j] && distance(next, p[center])) {
      p[j] = mix(p[center], next, -distance(p[j], p[center]) / distance(next, p[center]))
    }
  }

  return p
}

/** Provides an editing surface, keyboard bindings, drawing mode and SVG import. */
export function usePathEditor(props: PathEditorProps) {
  const latest = useRef(props)
  const [model] = useState(() => {
    const { width: w = 270, height: h = 134 } = props
    const points = parse(props.value ?? props.defaultValue ?? '') ?? [
      { x: w * 0.1, y: h * 0.8 },
      { x: w * 0.4, y: h * 0.8 },
      { x: w * 0.6, y: h * 0.2 },
      { x: w * 0.9, y: h * 0.2 },
    ]

    const state = proxy({ points, drawing: false })
    let drag: { id: number; original: Point[]; index: number; samples: Point[] } | undefined
    function cancel() {
      if (drag) {
        state.points = drag.original
      }

      drag = undefined
      state.drawing = false
    }

    function commit(p: Point[]) {
      if (latest.current.disabled) {
        return
      }

      const value = encode(p)

      if (latest.current.value === undefined) {
        state.points = p
      } else {
        state.points = parse(latest.current.value) ?? points
      }

      latest.current.onValueChange?.(value)
    }

    function setPath(value: string) {
      const p = parse(value)

      if (!p || latest.current.disabled) {
        return false
      }

      cancel()
      commit(p)
      return true
    }

    function remove(i: number) {
      const p = state.points.slice()

      if (i % 3 || p.length <= 4 || !p[i]) {
        return
      }

      p.splice(i === 0 ? 0 : i === p.length - 1 ? i - 2 : i - 1, 3)
      commit(p)
    }

    function insert(i: number, t = 0.5) {
      const p = state.points.slice()

      if (i < 0 || i % 3 || !p[i + 3]) {
        return
      }

      p.splice(i + 1, 2, ...split(p, i, t))
      commit(p)
    }

    function sample(e: PointerEvent<HTMLDivElement>) {
      const box = e.currentTarget.getBoundingClientRect()
      const { width = 270, height = 134 } = latest.current

      return {
        x: ((e.clientX - box.left) * width) / (box.width || 1),
        y: ((e.clientY - box.top) * height) / (box.height || 1),
      }
    }

    let lastTap: { index: number; time: number } | undefined
    function onPointerDown(e: PointerEvent<HTMLDivElement>) {
      if (latest.current.disabled || drag || e.button !== 0) {
        return
      }

      const point = sample(e)
      const p = state.points
      const radius =
        (10 * (latest.current.width ?? 270)) / (e.currentTarget.getBoundingClientRect().width || 1)

      let index = -1,
        best = radius

      if (!state.drawing) {
        p.forEach((a, i) => {
          const d = distance(point, a)

          if (d < best) {
            best = d
            index = i
          }
        })

        if (index < 0) {
          let segment = -1,
            t = 0

          for (let i = 0; i < p.length - 1; i += 3) {
            for (let k = 1; k < 64; k++) {
              const d = distance(point, split(p, i, k / 64)[2])

              if (d < best) {
                best = d
                segment = i
                t = k / 64
              }
            }
          }

          if (segment >= 0) {
            insert(segment, t)
          }

          return
        }

        if (lastTap?.index === index && performance.now() - lastTap.time < 350) {
          lastTap = undefined
          remove(index)
          return
        }
      }

      e.currentTarget.setPointerCapture(e.pointerId)
      drag = { id: e.pointerId, index, original: p.slice(), samples: [point] }
    }

    function onPointerMove(e: PointerEvent<HTMLDivElement>) {
      if (!drag || drag.id !== e.pointerId) {
        return
      }

      const { samples, index, original } = drag
      const point = sample(e)

      if (index >= 0) {
        state.points = movePoint(original, index, point, e.altKey)
      } else if (distance(samples[samples.length - 1], point) >= 3) {
        samples.push(point)
        state.points = fit(samples)
      }
    }

    function onPointerUp(e: PointerEvent<HTMLDivElement>) {
      if (!drag || drag.id !== e.pointerId) {
        return
      }

      if (drag.index < 0) {
        onPointerMove(e)
      }

      if (drag.index >= 0 && distance(drag.samples[0], sample(e)) < 2) {
        lastTap = { index: drag.index, time: performance.now() }
        state.points = drag.original
        drag = undefined
        return
      }

      lastTap = undefined
      if (drag.index >= 0) {
        onPointerMove(e)
      } else if (drag.samples.length < 2) {
        cancel()
        return
      }

      const p = state.points.slice()

      drag = undefined
      state.drawing = false
      commit(p)
    }

    function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
      if (e.key === 'Escape') {
        cancel()
      }
    }

    function getPointProps(i: number) {
      return {
        'aria-label': (i % 3 ? 'Tangent ' : 'Anchor ') + (i + 1),
        onKeyDown(e: KeyboardEvent<HTMLButtonElement>) {
          if (drag || latest.current.disabled) {
            return
          }

          const p = state.points

          if (e.key === 'Delete' || e.key === 'Backspace') {
            e.preventDefault()
            remove(i)
            return
          }

          if (e.key === 'Enter') {
            e.preventDefault()
            insert(Math.min(i - (i % 3), p.length - 4))
            return
          }

          const dx = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0,
            dy = e.key === 'ArrowUp' ? -1 : e.key === 'ArrowDown' ? 1 : 0

          if (dx || dy) {
            e.preventDefault()

            const step = e.shiftKey ? 10 : 1

            commit(movePoint(p, i, { x: p[i].x + dx * step, y: p[i].y + dy * step }, e.altKey))
          }
        },
      }
    }

    return {
      state,
      cancel,
      controller: {
        state$: readonly(state),
        surfaceProps: {
          onPointerDown,
          onPointerMove,
          onPointerUp,
          onPointerCancel: cancel,
          onLostPointerCapture() {
            if (drag) {
              cancel()
            }
          },
          onKeyDown,
        },
        getPointProps,
        getPath(snapshot: Snapshot<typeof state>) {
          return encode(snapshot.points)
        },
        setPath,
        insert,
        remove,
        cancel,
        draw() {
          if (!latest.current.disabled) {
            cancel()
            state.drawing = true
          }
        },
      },
    }
  })

  useLayoutEffect(() => {
    latest.current = props
  }, [props])

  useLayoutEffect(() => {
    model.cancel()

    const next = parse(props.value ?? '')

    if (next) {
      model.state.points = next
    }
  }, [props.value, props.disabled, model])

  return model.controller
}

/** Draw and edit an open cubic path inline or over artwork. */
export function PathEditor(props: PathEditorProps) {
  const { width = 270, height = 134 } = props
  const editor = usePathEditor(props)
  const state = useSnapshot(editor.state$)
  const { drawing, points } = state

  return (
    <div className={cx(props.className, props.classNames?.root)}>
      <span className={props.classNames?.label}>{props.label}</span>
      <button
        type="button"
        disabled={props.disabled}
        className={props.classNames?.draw}
        onClick={drawing ? editor.cancel : editor.draw}
      >
        {drawing ? 'Cancel drawing' : 'Draw'}
      </button>
      <div
        className={cx(styles.pathSurface, props.classNames?.surface)}
        style={{ width, height }}
        {...editor.surfaceProps}
        tabIndex={0}
        aria-label={props.label}
      >
        {props.children}
        <svg
          className={props.classNames?.graph}
          width={width}
          height={height}
          viewBox={'0 0 ' + width + ' ' + height}
          style={{ position: 'absolute', left: 0, top: 0 }}
        >
          {points.map((p, i) =>
            i % 3 ? (
              <path
                className={props.classNames?.guide}
                key={i}
                stroke="currentColor"
                opacity={0.45}
                d={
                  'M' +
                  p.x +
                  ' ' +
                  p.y +
                  ' L' +
                  points[i % 3 === 1 ? i - 1 : i + 1].x +
                  ' ' +
                  points[i % 3 === 1 ? i - 1 : i + 1].y
                }
              />
            ) : null,
          )}
          <path
            className={props.classNames?.curve}
            d={editor.getPath(state)}
            stroke="currentColor"
            strokeWidth={2}
            fill="none"
          />
        </svg>
        {!drawing &&
          points.map((p, i) => (
            <button
              type="button"
              disabled={props.disabled}
              key={i}
              {...editor.getPointProps(i)}
              className={cx(
                styles.pathPoint,
                i % 3 ? props.classNames?.tangent : props.classNames?.anchor,
              )}
              style={{ left: p.x - 6, top: p.y - 6, borderRadius: i % 3 ? 6 : 0 }}
            />
          ))}
      </div>
    </div>
  )
}
