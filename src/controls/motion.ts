import { type Value, useValue, useDerive, Values } from 'one/values'
import type { JSX } from 'one/jsx'
import { useLayoutEffect, useRef, useState } from 'react'
import { useMotion } from 'onyxia/polish/motion.js'

/** One motion bindings for an individual visual part. */
export type PartMotion = NonNullable<JSX.IntrinsicElements['div']['motion']>

/** Live values for custom presentation bindings. */
export type PresentationProgress = {
  /** Visibility from zero to one, including interrupted transitions. */
  openProgress: Value<number>
  /** Inverse visibility, from zero when visible to one when dismissed. */
  dismissProgress: Value<number>
  /** Sheet drag displacement in pixels. */
  dragOffset: Value<number>
}

type Parts = {
  /** Fade by default, or add scale or vertical travel. Popups scale from the trigger. */
  preset?: 'fade' | 'fadeScale' | 'slideUp' | 'slideDown'
  /** Bind values to the panel or notification. */
  surface?: PartMotion
  /** Bind values to the overlay behind the panel. */
  backdrop?: PartMotion
}

/** Override individual motion properties or derive bindings from live progress. Pass false for instant changes. */
export type PresentationMotion = false | Parts | ((state: PresentationProgress) => Parts)

export function usePresentation(
  open: boolean,
  motion?: PresentationMotion,
  complete?: (open: boolean) => void,
) {
  const policy = useMotion()
  const phase = open ? 'enter' : 'exit'
  const duration = motion === false ? 0 : policy.duration(phase)
  const openProgress = useValue(0)
  const dragOffset = useValue(0)
  const dismissProgress = useDerive(() => 1 - openProgress.get(), [openProgress])
  const [retained, setRetained] = useState(open)
  const callback = useRef(complete)
  const last = useRef(open)
  const pending = useRef(false)

  useLayoutEffect(() => {
    callback.current = complete
  })

  const [a, b, c, d] = policy.curve(phase)

  useLayoutEffect(() => {
    let active = true

    if (last.current !== open) {
      pending.current = true
      last.current = open
    }

    if (open) {
      setRetained(true)
    }

    const target = open ? 1 : 0
    function finish() {
      if (!active) {
        return
      }

      setRetained(open)
      if (pending.current) {
        pending.current = false
        callback.current?.(open)
      }
    }

    const remaining = Math.abs(target - openProgress.get()) * duration

    if (remaining < 1) {
      openProgress.set(target)
      finish()
    } else {
      void openProgress
        .setSource(Values.timing(target, { duration: remaining, easing: [a, b, c, d] }))
        .then((done) => {
          if (done) {
            finish()
          }
        })
    }

    return () => {
      active = false
      openProgress.stopAnimation()
    }
  }, [open, duration, a, b, c, d, openProgress])

  const state = { openProgress, dismissProgress, dragOffset }
  const custom = typeof motion === 'function' ? motion(state) : motion || {}
  const amount = policy.amount
  const preset = custom.preset
  const travel = preset === 'slideUp' ? 16 : preset === 'slideDown' ? -16 : 0
  const scale = useDerive(
    () => 1 - 0.05 * amount * dismissProgress.get(),
    [amount, dismissProgress],
  )

  const slide = useDerive(
    () => travel * amount * dismissProgress.get(),
    [travel, amount, dismissProgress],
  )

  const recipe = preset === 'fadeScale' ? { scale } : travel ? { translateY: slide } : {}
  function bind(part?: PartMotion): PartMotion | undefined {
    if (!duration) {
      return undefined
    }

    if (!policy.amount) {
      return { opacity: openProgress }
    }

    return { opacity: openProgress, ...part }
  }

  return {
    openProgress,
    mounted: open || retained,
    dragOffset,
    scaleFromAnchor: preset === 'fadeScale' && !!duration && !!amount,
    slide: travel && duration && amount && !custom.surface?.translateY ? slide : undefined,
    surface: bind({ ...recipe, ...custom.surface }),
    backdrop: bind(custom.backdrop),
    policy,
  }
}

export function useControlProgress(
  target: number,
  phase: 'feedback' | 'reposition' = 'feedback',
  direct = false,
) {
  const value = useValue(target)
  const policy = useMotion()
  const duration = !direct && policy.amount ? policy.duration(phase) : 0
  const [a, b, c, d] = policy.curve(phase)

  useLayoutEffect(() => {
    if (!duration) {
      value.set(target)
    } else if (value.get() !== target) {
      void value.setSource(Values.timing(target, { duration, easing: [a, b, c, d] }))
    }

    return () => value.stopAnimation()
  }, [target, duration, a, b, c, d, value])

  return value
}
