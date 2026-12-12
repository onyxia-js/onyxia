import { useReducedMotion } from 'one'
import * as values from 'one/values'
import { useDeriveFields, useValue } from 'one/values'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { Rect } from './math'
import { createMorphPlan } from './morph'
import { measureTrigger } from './trigger-geometry'
import type { LightboxTransition } from './viewer'

type Plan = NonNullable<ReturnType<typeof createMorphPlan>>
type Options = {
  open: boolean
  index: number
  width: number
  height: number
  isImage: boolean
  triggerScroll: 'smooth' | 'instant' | false
  transition?: LightboxTransition
  getTrigger?(index: number): HTMLElement | null
  getViewportRect(): Rect | null
}

/** Coordinates modal presence and interruption-safe thumbnail motion. */
export function useMorph(options: Options) {
  const reduced = useReducedMotion()
  const progress = useValue(1)
  const [presented, setPresented] = useState(false)
  const [plan, setPlan] = useState<Plan | null>(null)
  const [morphing, setMorphing] = useState(false)
  const opened = useRef(false)
  const pendingIndex = useRef<number | null>(null)
  const closing = useRef(false)
  const generation = useRef(0)
  const latest = useRef(options)

  latest.current = options

  const fields = useDeriveFields(() => {
    const frame = plan?.sample(progress.get())

    if (!frame) {
      return {
        x: 0,
        y: 0,
        width: 0,
        height: 0,
        radius: 0,
        imageX: 0,
        imageY: 0,
        imageWidth: 0,
        imageHeight: 0,
      }
    }

    return {
      x: frame.clip.x,
      y: frame.clip.y,
      width: frame.clip.w,
      height: frame.clip.h,
      radius: frame.radius,
      imageX: frame.img.x - frame.clip.x,
      imageY: frame.img.y - frame.clip.y,
      imageWidth: frame.img.w,
      imageHeight: frame.img.h,
    }
  }, [progress, plan])

  const ready = options.width > 0 && options.height > 0

  useLayoutEffect(() => {
    const current = latest.current

    if (current.open && !presented) {
      setPresented(true)
      return
    }

    if (!presented) {
      return
    }

    if (current.open && opened.current) {
      return
    }

    // A late image must not start an opening animation for another selection.
    if (
      current.open &&
      pendingIndex.current !== null &&
      pendingIndex.current !== current.index
    ) {
      pendingIndex.current = null
      opened.current = true
      closing.current = false
      generation.current++
      progress.set(1)
      setPlan(null)
      setMorphing(false)
      return
    }

    const trigger = current.getTrigger?.(current.index)

    if (!current.open && trigger && current.triggerScroll) {
      trigger.scrollIntoView?.({
        block: 'nearest',
        inline: 'nearest',
        behavior: 'auto',
      })
    }

    const viewport = current.getViewportRect()

    if (
      current.open &&
      trigger &&
      current.isImage &&
      !reduced &&
      (!ready || !viewport)
    ) {
      pendingIndex.current = current.index
      return
    }

    pendingIndex.current = null

    const geometry = trigger ? measureTrigger(trigger) : null
    const nextPlan =
      !reduced && current.isImage && viewport && geometry && ready
        ? createMorphPlan({
            ...geometry,
            viewport,
            imageWidth: current.width,
            imageHeight: current.height,
          })
        : null

    const token = ++generation.current

    if (current.open) {
      opened.current = true
      if (!nextPlan) {
        closing.current = false
        progress.set(1)
        setPlan(null)
        setMorphing(false)
        return
      }

      if (!closing.current) {
        progress.set(0)
      }

      closing.current = false
      setPlan(nextPlan)
      setMorphing(true)

      const source =
        current.transition && 'type' in current.transition
          ? values.Values.spring(1, current.transition)
          : values.Values.timing(
              1,
              current.transition ?? { duration: 260, easing: [0.2, 0, 0, 1] },
            )

      void progress.setSource(source).then((finished) => {
        if (finished && generation.current === token) {
          setMorphing(false)
          setPlan(null)
        }
      })
    } else {
      opened.current = false
      if (!nextPlan) {
        closing.current = false
        progress.set(1)
        setPlan(null)
        setMorphing(false)
        setPresented(false)
        return
      }

      closing.current = true
      setPlan(nextPlan)
      setMorphing(true)

      const source =
        current.transition && 'type' in current.transition
          ? values.Values.spring(0, current.transition)
          : values.Values.timing(
              0,
              current.transition ?? { duration: 220, easing: [0.4, 0, 1, 1] },
            )

      void progress.setSource(source).then((finished) => {
        if (finished && generation.current === token) {
          closing.current = false
          setMorphing(false)
          setPlan(null)
          setPresented(false)
        }
      })
    }
  }, [
    options.open,
    presented,
    ready,
    options.index,
    options.isImage,
    reduced,
    progress,
  ])

  useEffect(
    () => () => {
      generation.current++
      progress.stopAnimation()
    },
    [progress],
  )

  return { presented, morphing, fields, progress, reduced }
}
