import { dialog } from '@ui-sdk/core/dialog'
import { useWindowSize } from 'one'
import {
  type SpringConfig,
  type TimingConfig,
  useDerive,
  useDeriveFields,
} from 'one/values'

import { createParts } from 'onyxia/ui-sdk/index.js'
import {
  Video,
  VideoControls,
  type VideoControlLabels,
  type VideoController,
} from 'onyxia/video/index.js'

import { type ReactNode, useEffect, useRef, useState } from 'react'
import { fit } from './math'
import { MediaImage } from './media-image'
import { ThumbnailStrip } from './thumbnails'
import { useInteraction } from './use-interaction'
import { useMorph } from './use-morph'
import styles from './viewer.module.css'

const Dialog = createParts(dialog, {
  backdrop: 'div',
  content: 'div',
  title: 'h2',
  close: 'button',
})

/** An image or video displayed by the lightbox. */
export interface LightboxMedia {
  /** Media URL or bundled asset. An empty image source reports a load failure. */
  src: string
  /** Accessible description of the media. */
  alt: string
  /** Original width in pixels, used to fit images before they load. */
  width?: number
  /** Original height in pixels, used to fit images before they load. */
  height?: number
  /** Responsive image candidates used on the web.
   * @platform web
   */
  srcSet?: string
  /** Expected display size for responsive image selection on the web.
   * @platform web
   */
  sizes?: string
  /** Poster image for a video, also used in thumbnails and swipe previews. */
  poster?: string
  /** App-owned caption shown below the viewer. */
  caption?: ReactNode
  /** Media kind; defaults to image. */
  type?: 'image' | 'video'
}

/** A tap on an image or its surrounding backdrop. */
export interface LightboxTapEvent {
  /** Index of the current media item. */
  index: number
  /** Whether the tap hit the fitted image or the backdrop. */
  target: 'image' | 'backdrop'
  /** Horizontal position relative to the fitted image, in image widths. */
  x: number
  /** Vertical position relative to the fitted image, in image heights. */
  y: number
  /** Input source reported by One. */
  pointerType: string
  /** Suppresses the default chrome toggle or backdrop dismissal. */
  preventDefault(): void
}

/** State and actions provided to app-owned lightbox controls. */
export interface LightboxControls {
  /** Selected media index. */
  index: number
  /** Number of media items. */
  count: number
  /** Whether the image is enlarged. */
  zoomed: boolean
  /** Request dismissal. */
  close(): void
  /** Request the preceding item, if one exists. */
  previous(): void
  /** Request the next item, if one exists. */
  next(): void
  /** Increase image magnification. */
  zoomIn(): void
  /** Decrease image magnification. */
  zoomOut(): void
  /** Restore the fitted image. */
  resetZoom(): void
}

/** Optional class names added to the default viewer parts. */
export interface LightboxClassNames {
  /** Full-screen backdrop. */
  backdrop?: string
  /** Dialog content. */
  content?: string
  /** Media gesture surface. */
  viewport?: string
  /** Displayed images. */
  image?: string
  /** Video player. */
  video?: string
  /** Image loading and error message container. */
  imageStatus?: string
  /** Controls container. */
  toolbar?: string
  /** Default control buttons. */
  button?: string
  /** Media caption. */
  caption?: string
  /** Scrollable thumbnail strip. */
  thumbnailScroll?: string
  /** Thumbnail row. */
  thumbnailRow?: string
  /** Thumbnail selection buttons. */
  thumbnail?: string
  /** Images inside thumbnail buttons. */
  thumbnailImage?: string
  /** Selection indicator in the thumbnail strip. */
  thumbnailIndicator?: string
  /** Placeholder for a video without a poster during paging. */
  videoPreview?: string
  /** Clipping container used during a thumbnail transition. */
  morphClip?: string
  /** Image used during a thumbnail transition. */
  morphImage?: string
}

function partClass(base: string, custom?: string): string {
  return custom ? `${base} ${custom}` : base
}

/** Text and formatters for the built-in viewer and video controls. */
export interface LightboxLabels {
  /** Accessible name of the dialog. */
  dialog: string
  /** Dismiss button. */
  close: string
  /** Accessible action for showing controls hidden by an image tap. */
  showControls: string
  /** Previous-item button. */
  previous: string
  /** Next-item button. */
  next: string
  /** Increase-zoom button. */
  zoomIn: string
  /** Decrease-zoom button. */
  zoomOut: string
  /** Message shown while an image loads. */
  imageLoading: string
  /** Message shown when an image fails to load. */
  imageError: string
  /** Retry button for a failed image. */
  retryImage: string
  /** Label shown for a video without a poster. */
  videoPlaceholder: string
  /** Formats the selected item count; index is zero-based. */
  counter(index: number, count: number): string
  /** Formats a thumbnail's accessible name; index is zero-based. */
  thumbnail(alt: string, index: number): string
  /** Labels for the built-in video transport. */
  video: Partial<VideoControlLabels>
}

const defaultLabels: LightboxLabels = {
  dialog: 'Media viewer',
  close: 'Close',
  showControls: 'Show controls',
  previous: 'Previous',
  next: 'Next',
  zoomIn: 'Zoom in',
  zoomOut: 'Zoom out',
  imageLoading: 'Loading image…',
  imageError: 'Image could not be loaded.',
  retryImage: 'Retry',
  videoPlaceholder: 'Video',
  counter: (index, count) => `${count ? index + 1 : 0} / ${count}`,
  thumbnail: (alt) => `Show ${alt}`,
  video: {},
}

/** One timing or physical spring settings for thumbnail transitions. */
export type LightboxTransition =
  | TimingConfig
  | ({ type: 'spring' } & SpringConfig)

/** Controlled media viewer configuration. */
export interface LightboxProps {
  /** Items to show in order. */
  media: readonly LightboxMedia[]
  /** Whether the viewer should be open. */
  open: boolean
  /** Called when the viewer requests a visibility change. */
  onOpenChange(open: boolean): void
  /** Selected item index. */
  index: number
  /** Called when the viewer requests a new item. */
  onIndexChange(index: number): void
  /** Maximum image magnification; defaults to 4. */
  maxZoom?: number
  /** Enables image zoom; defaults to true. */
  hasZoom?: boolean
  /** Enables trackpad pinch and modifier-wheel zoom on web. */
  hasWheelZoom?: boolean
  /** Allows backdrop taps to close the viewer; defaults to true. */
  hasBackdropDismiss?: boolean
  /** Element to focus after closing; defaults to the previously focused element. */
  finalFocusRef?: { readonly current: HTMLElement | null }
  /** Observes or cancels an image or backdrop tap. */
  onTap?: (event: LightboxTapEvent) => void
  /** Called when the selected image fails to load. */
  onImageError?(item: LightboxMedia, index: number): void
  /** Starts video playback when an item is shown. */
  autoPlay?: boolean
  /** Displays a selectable thumbnail strip. */
  showThumbnails?: boolean
  /** Keeps the selected trigger visible behind the viewer; defaults to smooth. */
  triggerScroll?: 'smooth' | 'instant' | false
  /** One timing or spring configuration for thumbnail transitions. */
  transition?: LightboxTransition
  /** Resolves an item's trigger for its opening and closing transition. */
  getTrigger?: (index: number) => HTMLElement | null
  /** Overrides labels and formatters for built-in controls. */
  labels?: Partial<LightboxLabels>
  /** Adds app-owned CSS classes to viewer parts. */
  classNames?: LightboxClassNames
  /** Replaces or hides video transport controls for video items. */
  renderVideoControls?: false | ((player: VideoController) => ReactNode)
  /** Replaces the default controls with app-owned content and actions. */
  renderControls?: (controls: LightboxControls) => ReactNode
}

/** Render a controlled image and video gallery in a full-screen modal. */
export function Lightbox({
  media,
  open,
  onOpenChange,
  index,
  onIndexChange,
  maxZoom = 4,
  hasZoom = true,
  hasWheelZoom = false,
  hasBackdropDismiss = true,
  finalFocusRef,
  onTap,
  onImageError,
  autoPlay = false,
  showThumbnails = false,
  getTrigger,
  triggerScroll = 'smooth',
  transition,
  renderControls,
  renderVideoControls,
  classNames,
  labels,
}: LightboxProps) {
  const text = { ...defaultLabels, ...labels }
  const item = media[index]
  const windowSize = useWindowSize()
  const morphing = useRef(false)
  const ignoreGesture = useRef(false)
  const latestTrigger = useRef(getTrigger)

  latestTrigger.current = getTrigger

  const [uiHidden, setUiHidden] = useState(false)
  const zoomLimit =
    hasZoom && Number.isFinite(maxZoom) ? Math.max(1, maxZoom) : 1

  const [attempt, setAttempt] = useState(0)
  const [loaded, setLoaded] = useState<{
    index: number
    src: string
    attempt: number
    status: 'loaded' | 'error'
    width: number
    height: number
  } | null>(null)

  const imageKey = { index, src: item?.src, attempt }
  const activeImage = useRef({ ...imageKey, open })
  const reportedError = useRef<typeof imageKey | null>(null)
  const sameImage = (a: typeof imageKey | null, b: typeof imageKey) =>
    a?.index === b.index && a?.src === b.src && a?.attempt === b.attempt

  if (
    !sameImage(activeImage.current, imageKey) ||
    activeImage.current.open !== open
  ) {
    reportedError.current = null
  }

  activeImage.current = { ...imageKey, open }

  const currentLoad = sameImage(loaded, imageKey) ? loaded : null
  const imageInvalid = !!item && item.type !== 'video' && !item.src.trim()
  const imageFailed = imageInvalid || currentLoad?.status === 'error'
  const imageLoading =
    item?.type !== 'video' && !!item && !currentLoad && !imageInvalid

  useEffect(() => {
    if (
      open &&
      item &&
      imageInvalid &&
      !sameImage(reportedError.current, imageKey)
    ) {
      reportedError.current = imageKey
      onImageError?.(item, index)
    }
  }, [open, index, item, imageInvalid, attempt, onImageError])

  const width = item?.width || currentLoad?.width || 0
  const height = item?.height || currentLoad?.height || 0
  const interaction = useInteraction({
    open,
    index,
    count: media.length,
    width: item?.type === 'video' ? windowSize.width : width,
    height: item?.type === 'video' ? windowSize.height : height,
    maxZoom: item?.type === 'video' ? 1 : zoomLimit,
    tapEnabled: item?.type !== 'video',
    wheelZoom: hasWheelZoom,
    motionOnly: true,
    canInteract: () => !morphing.current,
    canStartGesture: () => !ignoreGesture.current,
    onIndexChange,
    onClose: () => onOpenChange(false),
    onTap: ({ target, x, y, pointer }) => {
      let prevented = false

      onTap?.({
        index,
        target,
        x,
        y,
        pointerType: pointer,
        preventDefault: () => {
          prevented = true
        },
      })

      if (prevented) {
        return
      }

      if (target === 'backdrop' && hasBackdropDismiss) {
        onOpenChange(false)
      } else if (target === 'image') {
        setUiHidden((hidden) => !hidden)
      }
    },
  })

  const { viewport } = interaction
  const trackMotion = useDeriveFields(
    () => ({
      image: interaction.motion.x.get() + interaction.motion.trackOffset.get(),
      previous: -viewport.width + interaction.motion.trackOffset.get(),
      next: viewport.width + interaction.motion.trackOffset.get(),
    }),
    [interaction.motion.x, interaction.motion.trackOffset, viewport.width],
  )

  const morph = useMorph({
    open,
    index,
    width,
    height,
    isImage: item?.type !== 'video' && !imageFailed,
    getTrigger,
    triggerScroll,
    transition,
    getViewportRect: interaction.getViewportRect,
  })

  morphing.current = morph.morphing

  const backdropOpacity = useDerive(
    () =>
      Math.max(
        0,
        Math.min(1, morph.progress.get() * interaction.motion.presence.get()),
      ),
    [morph.progress, interaction.motion.presence],
  )

  const frame =
    width && height && viewport.width && viewport.height
      ? fit(width / height, {
          x: 0,
          y: 0,
          w: viewport.width,
          h: viewport.height,
        })
      : null

  useEffect(() => {
    if (!open || morph.morphing || !triggerScroll) {
      return
    }

    const timeout = setTimeout(() => {
      latestTrigger.current?.(index)?.scrollIntoView?.({
        block: 'nearest',
        inline: 'nearest',
        behavior:
          triggerScroll === 'smooth' && !morph.reduced ? 'smooth' : 'auto',
      })
    }, 150)

    return () => clearTimeout(timeout)
  }, [open, index, morph.morphing, morph.reduced, triggerScroll])

  useEffect(() => {
    setUiHidden(false)
  }, [index, open])

  useEffect(() => {
    if (open) {
      interaction.measure()
    }
  }, [
    open,
    morph.presented,
    interaction.measure,
    windowSize.width,
    windowSize.height,
  ])

  return (
    <Dialog.Root open={morph.presented} onOpenChange={onOpenChange}>
      <Dialog.Backdrop
        className={partClass(styles.backdrop, classNames?.backdrop)}
        motion={{ opacity: backdropOpacity }}
      />
      <Dialog.Content
        inline
        finalFocus={finalFocusRef ? () => finalFocusRef.current : undefined}
        className={partClass(styles.content, classNames?.content)}
        onKeyDown={(event) => {
          const target = event.target as HTMLElement | null

          if (
            event.defaultPrevented ||
            event.isComposing ||
            event.altKey ||
            event.ctrlKey ||
            event.metaKey ||
            event.shiftKey ||
            target?.closest?.(
              'input, textarea, select, [contenteditable], [role="slider"], [role="spinbutton"], [role="scrollbar"], [role="listbox"], [role="combobox"], [role="tablist"], [role="radiogroup"]',
            )
          ) {
            return
          }

          if (event.key === 'ArrowLeft' && index > 0) {
            event.preventDefault()
            onIndexChange(index - 1)
          } else if (event.key === 'ArrowRight' && index < media.length - 1) {
            event.preventDefault()
            onIndexChange(index + 1)
          }
        }}
      >
        <Dialog.Title className={styles.hidden}>{text.dialog}</Dialog.Title>
        <div
          ref={interaction.ref}
          className={partClass(styles.viewport, classNames?.viewport)}
          onPointerDown={(event) => {
            const target = event.target as HTMLElement | null

            ignoreGesture.current = Boolean(
              target?.closest?.(
                'button, input, select, textarea, a, [role="slider"]',
              ),
            )

            if (item?.type !== 'video' && !ignoreGesture.current) {
              event.preventDefault()
            }
          }}
        >
          {interaction.trackActive &&
            [-1, 1].map((direction) => {
              const neighbor = media[index + direction]

              if (!neighbor) {
                return null
              }

              const preview =
                neighbor.type === 'video' ? neighbor.poster : neighbor.src

              const motion = {
                translateX:
                  direction < 0 ? trackMotion.previous : trackMotion.next,
              }

              if (!preview) {
                return (
                  <div
                    key={`neighbor:${index + direction}`}
                    aria-hidden="true"
                    className={partClass(
                      styles.videoPreview,
                      classNames?.videoPreview,
                    )}
                    motion={motion}
                  >
                    {text.videoPlaceholder}
                  </div>
                )
              }

              return (
                <MediaImage
                  key={`neighbor:${index + direction}:${preview}`}
                  src={preview}
                  srcSet={
                    neighbor.type === 'video' ? undefined : neighbor.srcSet
                  }
                  sizes={neighbor.type === 'video' ? undefined : neighbor.sizes}
                  alt=""
                  aria-hidden="true"
                  className={partClass(styles.image, classNames?.image)}
                  style={{ left: 0, top: 0, width: '100%', height: '100%' }}
                  motion={motion}
                />
              )
            })}
          {item?.type === 'video' && open ? (
            <div
              className={styles.videoSlide}
              motion={{
                translateX: trackMotion.image,
                translateY: interaction.motion.y,
                scale: interaction.motion.scale,
              }}
            >
              <Video
                key={`${index}:${item.src}`}
                src={item.src}
                poster={item.poster}
                label={item.alt}
                autoPlay={autoPlay}
                controls={
                  renderVideoControls ??
                  (labels?.video
                    ? (player) => (
                        <VideoControls player={player} labels={labels.video} />
                      )
                    : undefined)
                }
                fit="contain"
                className={partClass(styles.video, classNames?.video)}
                surfaceStyle={{ width: '100%', flexGrow: 1, minHeight: 0 }}
              />
            </div>
          ) : (
            item &&
            item.type !== 'video' && (
              <MediaImage
                key={`${index}:${attempt}:${item.src}`}
                src={imageInvalid ? undefined : item.src}
                srcSet={item.srcSet}
                sizes={item.sizes}
                alt={item.alt}
                aria-hidden={imageFailed || undefined}
                className={partClass(styles.image, classNames?.image)}
                onLoad={(event) => {
                  if (!sameImage(activeImage.current, imageKey)) {
                    return
                  }

                  const image = event.currentTarget

                  setLoaded({
                    ...imageKey,
                    src: item.src,
                    status: 'loaded',
                    width: image.naturalWidth,
                    height: image.naturalHeight,
                  })

                  interaction.measure()
                }}
                onError={() => {
                  if (!sameImage(activeImage.current, imageKey)) {
                    return
                  }

                  setLoaded({
                    ...imageKey,
                    src: item.src,
                    status: 'error',
                    width: 0,
                    height: 0,
                  })

                  if (
                    activeImage.current.open &&
                    !sameImage(reportedError.current, imageKey)
                  ) {
                    reportedError.current = imageKey
                    onImageError?.(item, index)
                  }
                }}
                style={{
                  left: frame?.x ?? 0,
                  top: frame?.y ?? 0,
                  width: frame?.w ?? '100%',
                  height: frame?.h ?? '100%',
                  transformOrigin: '0 0',
                  opacity: morph.morphing || imageFailed ? 0 : 1,
                }}
                motion={{
                  translateX: trackMotion.image,
                  translateY: interaction.motion.y,
                  scale: interaction.motion.scale,
                }}
              />
            )
          )}
          {(imageLoading || imageFailed) && (
            <div
              className={partClass(styles.imageStatus, classNames?.imageStatus)}
            >
              {imageFailed ? (
                <>
                  <span role="alert" aria-label={text.imageError}>
                    {text.imageError}
                  </span>
                  <button
                    type="button"
                    className={partClass(styles.button, classNames?.button)}
                    onClick={() => setAttempt((value) => value + 1)}
                  >
                    {text.retryImage}
                  </button>
                </>
              ) : (
                <span role="status" aria-label={text.imageLoading}>
                  {text.imageLoading}
                </span>
              )}
            </div>
          )}
          {morph.morphing && item?.type !== 'video' && item && (
            <div
              aria-hidden="true"
              className={partClass(styles.morphClip, classNames?.morphClip)}
              motion={{
                translateX: morph.fields.x,
                translateY: morph.fields.y,
                width: morph.fields.width,
                height: morph.fields.height,
                borderRadius: morph.fields.radius,
              }}
            >
              <MediaImage
                src={item.src}
                srcSet={item.srcSet}
                sizes={item.sizes}
                alt=""
                className={partClass(styles.morphImage, classNames?.morphImage)}
                motion={{
                  translateX: morph.fields.imageX,
                  translateY: morph.fields.imageY,
                  width: morph.fields.imageWidth,
                  height: morph.fields.imageHeight,
                }}
              />
            </div>
          )}
        </div>
        {uiHidden && (
          <button
            type="button"
            className={partClass(
              `${styles.button} ${styles.revealControls}`,
              classNames?.button,
            )}
            onClick={() => setUiHidden(false)}
          >
            {text.showControls}
          </button>
        )}
        {!uiHidden &&
          (renderControls ? (
            <div className={partClass(styles.toolbar, classNames?.toolbar)}>
              {renderControls({
                index,
                count: media.length,
                zoomed: interaction.zoomed,
                close: () => onOpenChange(false),
                previous: () => {
                  if (index > 0) {
                    onIndexChange(index - 1)
                  }
                },
                next: () => {
                  if (index < media.length - 1) {
                    onIndexChange(index + 1)
                  }
                },
                zoomIn: () => interaction.send({ kind: 'zoomBy', factor: 1.5 }),
                zoomOut: () =>
                  interaction.send({ kind: 'zoomBy', factor: 1 / 1.5 }),
                resetZoom: () => interaction.send({ kind: 'resetZoom' }),
              })}
            </div>
          ) : (
            <div className={partClass(styles.toolbar, classNames?.toolbar)}>
              <Dialog.Close
                className={partClass(styles.button, classNames?.button)}
              >
                {text.close}
              </Dialog.Close>
              <button
                type="button"
                className={partClass(styles.button, classNames?.button)}
                disabled={index <= 0}
                onClick={() => onIndexChange(index - 1)}
              >
                {text.previous}
              </button>
              <span aria-live="polite">
                {text.counter(index, media.length)}
              </span>
              <button
                type="button"
                className={partClass(styles.button, classNames?.button)}
                disabled={index >= media.length - 1}
                onClick={() => onIndexChange(index + 1)}
              >
                {text.next}
              </button>
              <button
                type="button"
                className={partClass(styles.button, classNames?.button)}
                disabled={item?.type === 'video' || zoomLimit <= 1}
                onClick={() =>
                  interaction.send({ kind: 'zoomBy', factor: 1.5 })
                }
              >
                {text.zoomIn}
              </button>
              <button
                type="button"
                className={partClass(styles.button, classNames?.button)}
                disabled={item?.type === 'video' || zoomLimit <= 1}
                onClick={() =>
                  interaction.send({ kind: 'zoomBy', factor: 1 / 1.5 })
                }
              >
                {text.zoomOut}
              </button>
            </div>
          ))}
        {!uiHidden && showThumbnails && media.length > 1 && (
          <ThumbnailStrip
            items={media}
            index={index}
            trackOffset={interaction.motion.trackOffset}
            viewportWidth={interaction.viewport.width}
            onSelect={onIndexChange}
            label={text.thumbnail}
            videoPlaceholder={text.videoPlaceholder}
            classNames={classNames}
          />
        )}
        {!uiHidden && item?.caption != null && (
          <div className={partClass(styles.caption, classNames?.caption)}>
            {item.caption}
          </div>
        )}
      </Dialog.Content>
    </Dialog.Root>
  )
}
