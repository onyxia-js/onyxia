import { Rounded } from 'onyxia/polish/corners.js'
import { useModalSurface } from 'onyxia/controls/modal.js'
import type { JSX } from 'one/jsx'
import { Focus } from 'one/ui'
import { useWindowSize } from 'one'
import { type SpringConfig, type TimingConfig, useDerive, useDeriveFields } from 'one/values'

import {
  Video,
  VideoControls,
  type VideoControlLabels,
  type VideoController,
} from 'onyxia/video/index.js'

import {
  createContext,
  type ComponentProps,
  type ReactNode,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react'

import { MediaImage } from './media-image'
import { ThumbnailStrip } from './thumbnails'
import { useLightbox, type LightboxTriggerProps } from './use-gallery'
import { useLightboxInteraction } from './headless'
import { useMorph } from './use-morph'
import styles from './viewer.module.css'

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

function partClass(...classes: (string | false | undefined)[]): string {
  return classes.filter(Boolean).join(' ')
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
export type LightboxTransition = TimingConfig | ({ type: 'spring' } & SpringConfig)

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
  /** Removes the default colors and decoration while keeping interaction layout. */
  unstyled?: boolean
  /** Adds app-owned CSS classes to viewer parts. */
  classNames?: LightboxClassNames
  /** Replaces or hides video transport controls for video items. */
  renderVideoControls?: false | ((player: VideoController) => ReactNode)
  /** Replaces the default controls with app-owned content and actions. */
  renderControls?: (controls: LightboxControls) => ReactNode
}

/** Coordinate media loading, transitions, visibility and gestures for a controlled viewer. */
export function useLightboxViewer({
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
  getTrigger,
  triggerScroll = 'smooth',
  transition,
  renderVideoControls,
  classNames,
  unstyled,
  labels,
}: LightboxProps) {
  const text = { ...defaultLabels, ...labels }
  const item = index >= 0 ? media[index] : undefined
  const windowSize = useWindowSize()
  const morphing = useRef(false)
  const ignoreGesture = useRef(false)
  const latestTrigger = useRef(getTrigger)

  latestTrigger.current = getTrigger

  const [uiHidden, setUiHidden] = useState(false)
  const zoomLimit = hasZoom && Number.isFinite(maxZoom) ? Math.max(1, maxZoom) : 1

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

  if (!sameImage(activeImage.current, imageKey) || activeImage.current.open !== open) {
    reportedError.current = null
  }

  activeImage.current = { ...imageKey, open }

  const currentLoad = sameImage(loaded, imageKey) ? loaded : null
  const imageInvalid = !!item && item.type !== 'video' && !item.src.trim()
  const imageFailed = imageInvalid || currentLoad?.status === 'error'
  const imageLoading = item?.type !== 'video' && !!item && !currentLoad && !imageInvalid

  useEffect(() => {
    if (open && item && imageInvalid && !sameImage(reportedError.current, imageKey)) {
      reportedError.current = imageKey
      onImageError?.(item, index)
    }
  }, [open, index, item, imageInvalid, attempt, onImageError])

  const width = item?.width || currentLoad?.width || 0
  const height = item?.height || currentLoad?.height || 0
  const interaction = useLightboxInteraction({
    open,
    index,
    count: media.length,
    imageWidth: item?.type === 'video' ? windowSize.width : width,
    imageHeight: item?.type === 'video' ? windowSize.height : height,
    maxZoom: item?.type === 'video' ? 1 : zoomLimit,
    tapEnabled: item?.type !== 'video',
    wheelZoom: hasWheelZoom,
    trackMotionInReact: false,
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
  const neighbors = useDeriveFields(
    () => ({
      previous: -viewport.width + interaction.motion.trackOffset.get(),
      next: viewport.width + interaction.motion.trackOffset.get(),
    }),
    [interaction.motion.trackOffset, viewport.width],
  )

  const trackMotion = { ...neighbors, image: interaction.motion.imageX }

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
    () => Math.max(0, Math.min(1, morph.progress.get() * interaction.motion.presence.get())),
    [morph.progress, interaction.motion.presence],
  )

  const fitted = interaction.frame
  const frame =
    fitted && item?.type !== 'video'
      ? { x: fitted.x, y: fitted.y, w: fitted.width, h: fitted.height }
      : null

  useEffect(() => {
    if (!open || morph.morphing || !triggerScroll) {
      return
    }

    const timeout = setTimeout(() => {
      latestTrigger.current?.(index)?.scrollIntoView?.({
        block: 'nearest',
        inline: 'nearest',
        behavior: triggerScroll === 'smooth' && !morph.reduced ? 'smooth' : 'auto',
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
  }, [open, morph.presented, interaction.measure, windowSize.width, windowSize.height])

  const controls: LightboxControls = {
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
    zoomIn: interaction.zoomIn,
    zoomOut: interaction.zoomOut,
    resetZoom: interaction.resetZoom,
  }

  return {
    media,
    item,
    index,
    open,
    onOpenChange,
    onIndexChange,
    finalFocusRef,
    triggerScroll,
    latestTrigger,
    text,
    labels,
    classNames,
    unstyled,
    morph,
    backdropOpacity,
    interaction,
    viewportProps: {
      ref: interaction.ref,
      onPointerDown: (event: import('react').PointerEvent<HTMLDivElement>) => {
        const target = event.target as HTMLElement | null

        ignoreGesture.current = Boolean(
          target?.closest?.('button, input, select, textarea, a, [role="slider"]'),
        )

        if (item?.type !== 'video' && !ignoreGesture.current) {
          event.preventDefault()
        }
      },
    },
    trackMotion,
    frame,
    zoomLimit,
    renderVideoControls,
    autoPlay,
    imageLoading,
    imageFailed,
    imageInvalid,
    imageKey: `${index}:${attempt}:${item?.src}`,
    imageProps: {
      src: imageInvalid ? undefined : item?.src,
      alt: item?.alt,
      onLoad: (event) => {
        if (!item || !sameImage(activeImage.current, imageKey)) {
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
      },
      onError: () => {
        if (!item || !sameImage(activeImage.current, imageKey)) {
          return
        }

        setLoaded({
          ...imageKey,
          src: item.src,
          status: 'error',
          width: 0,
          height: 0,
        })

        if (activeImage.current.open && !sameImage(reportedError.current, imageKey)) {
          reportedError.current = imageKey
          onImageError?.(item, index)
        }
      },
    } satisfies import('react').JSX.IntrinsicElements['img'],
    attempt,
    retry: () => setAttempt((value) => value + 1),
    uiHidden,
    setUiHidden,
    controls,
  }
}

const ViewerContext = createContext<
  | (ReturnType<typeof useLightboxViewer> & {
      triggerProps?: (index: number) => LightboxTriggerProps
    })
  | null
>(null)

function useViewerContext() {
  const viewer = useContext(ViewerContext)

  if (!viewer) {
    throw new Error('Lightbox parts must be placed inside Lightbox.Root')
  }

  return viewer
}

function ViewerRoot({
  children,
  triggerProps,
  ...props
}: LightboxProps & {
  children: ReactNode
  triggerProps?: (index: number) => LightboxTriggerProps
}) {
  const viewer = useLightboxViewer(props)

  return (
    <ViewerContext.Provider value={{ ...viewer, triggerProps }}>{children}</ViewerContext.Provider>
  )
}

/** Configuration for a gallery assembled from Lightbox parts. */
export interface LightboxRootProps extends Omit<
  LightboxProps,
  | 'open'
  | 'index'
  | 'onOpenChange'
  | 'onIndexChange'
  | 'getTrigger'
  | 'showThumbnails'
  | 'renderControls'
> {
  /** Controlled visibility. */
  open?: boolean
  /** Initial uncontrolled visibility. */
  defaultOpen?: boolean
  /** Controlled selected item. */
  index?: number
  /** Initial uncontrolled selected item. */
  defaultIndex?: number
  /** Observes requests to open or close. */
  onOpenChange?(open: boolean): void
  /** Observes requests to select another item. */
  onIndexChange?(index: number): void
  /** Gallery triggers and viewer parts. */
  children: ReactNode
}

/** Own gallery state and share viewer behavior with the composed parts. */
export function LightboxRoot({
  open,
  defaultOpen,
  index,
  defaultIndex,
  onOpenChange,
  onIndexChange,
  ...props
}: LightboxRootProps) {
  const gallery = useLightbox({
    media: props.media,
    isOpen: open,
    defaultOpen,
    index,
    defaultIndex,
    onOpenChange,
    onIndexChange,
  })

  return (
    <ViewerRoot
      {...props}
      open={gallery.isOpen}
      index={gallery.index}
      onOpenChange={gallery.setOpen}
      onIndexChange={gallery.goTo}
      getTrigger={gallery.getTrigger}
      triggerProps={gallery.getTriggerProps}
    />
  )
}

/** Render an opening button registered for thumbnail transitions. */
export function LightboxTrigger({
  index,
  children,
  className,
  render,
}: {
  index: number
  children: ReactNode
  className?: string
  render?: (
    props: LightboxTriggerProps & {
      type: 'button'
      children: ReactNode
      className?: string
    },
  ) => ReactNode
}) {
  const trigger = useViewerContext().triggerProps

  if (!trigger) {
    throw new Error('Lightbox.Trigger requires Lightbox.Root')
  }

  const props = {
    ...trigger(index),
    type: 'button' as const,
    children,
    className,
  }

  return render ? render(props) : <button {...props} type="button" />
}

/** Render the modal backdrop, including its animated opacity. */
export function LightboxBackdrop({ className }: { className?: string }) {
  const { classNames, unstyled, backdropOpacity } = useViewerContext()

  const { morph } = useViewerContext()

  if (!morph.presented) {
    return null
  }

  return (
    <div
      aria-hidden
      data-modal-backdrop
      className={partClass(
        styles.backdrop,
        !unstyled && styles.backdropTheme,
        classNames?.backdrop,
        className,
      )}
      motion={{ opacity: backdropOpacity }}
    />
  )
}

/** Render the dialog shell and preserve focus, dismissal, and keyboard paging. */
export function LightboxContent({
  children,
  className,
  'aria-label': label,
  render,
}: {
  children: ReactNode
  className?: string
  'aria-label'?: string
  render?: ComponentProps<typeof Focus.Scope>['render']
}) {
  const viewer = useViewerContext()
  const { morph, classNames, unstyled, text } = viewer
  const scopeProps = useLightboxContent(viewer)

  if (!morph.presented) {
    return null
  }

  return (
    <Focus.Scope
      {...scopeProps}
      aria-label={label ?? text.dialog}
      render={render}

      className={partClass(
        styles.content,
        !unstyled && styles.contentTheme,
        classNames?.content,
        className,
      )}
    >
      <h2 className={styles.hidden}>{label ?? text.dialog}</h2>
      {children}
      <LightboxShowControls />
    </Focus.Scope>
  )
}

/** Attach the shared gestures to an app-positioned viewport. */
export function LightboxViewport({
  children,
  className,
}: {
  children: ReactNode
  className?: string
}) {
  const { viewportProps, classNames } = useViewerContext()

  return (
    <div className={partClass(styles.viewport, classNames?.viewport, className)} {...viewportProps}>
      {children}
    </div>
  )
}

/** Render the current image or video, swipe previews, transitions, and image retry. */
export function LightboxMediaView() {
  const {
    interaction,
    media,
    index,
    trackMotion,
    text,
    classNames,
    unstyled,
    item,
    open,
    autoPlay,
    renderVideoControls,
    labels,
    imageKey,
    imageFailed,
    imageLoading,
    imageProps,
    frame,
    morph,
    retry,
  } = useViewerContext()

  return (
    <>
      {interaction.trackActive &&
        [-1, 1].map((direction) => {
          const neighbor = media[index + direction]

          if (!neighbor) {
            return null
          }

          const preview = neighbor.type === 'video' ? neighbor.poster : neighbor.src

          const motion = {
            translateX: direction < 0 ? trackMotion.previous : trackMotion.next,
          }

          if (!preview) {
            return (
              <div
                key={`neighbor:${index + direction}`}
                aria-hidden="true"
                className={partClass(
                  styles.videoPreview,
                  !unstyled && styles.videoPreviewTheme,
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
              srcSet={neighbor.type === 'video' ? undefined : neighbor.srcSet}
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
                ? (player) => <VideoControls player={player} labels={labels.video} />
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
            key={imageKey}
            srcSet={item.srcSet}
            sizes={item.sizes}
            aria-hidden={imageFailed || undefined}
            className={partClass(styles.image, classNames?.image)}
            {...imageProps}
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
        <div className={partClass(styles.imageStatus, classNames?.imageStatus)}>
          {imageFailed ? (
            <>
              <span role="alert" aria-label={text.imageError}>
                {text.imageError}
              </span>
              <Rounded.button
                cornerRadius={unstyled ? 0 : 6}
                type="button"
                className={partClass(!unstyled && styles.button, classNames?.button)}
                onClick={retry}
              >
                {text.retryImage}
              </Rounded.button>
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
    </>
  )
}

function LightboxShowControls() {
  const { uiHidden, setUiHidden, classNames, text, unstyled } = useViewerContext()

  return (
    <>
      {uiHidden && (
        <Rounded.button
          cornerRadius={unstyled ? 0 : 6}
          type="button"
          className={partClass(
            styles.revealControls,
            !unstyled && styles.button,
            classNames?.button,
          )}
          onClick={() => setUiHidden(false)}
        >
          {text.showControls}
        </Rounded.button>
      )}
    </>
  )
}

/** Read the active viewer controls without rendering a toolbar. */
export function useLightboxControls(): LightboxControls {
  return useViewerContext().controls
}

/** Place the viewer controls in an app-owned layout. */
export function LightboxToolbar({
  children,
  className,
}: {
  children: ReactNode | ((controls: LightboxControls) => ReactNode)
  className?: string
}) {
  const controls = useLightboxControls()
  const { uiHidden, classNames } = useViewerContext()

  if (uiHidden) {
    return null
  }

  return (
    <div className={partClass(styles.toolbar, classNames?.toolbar, className)}>
      {typeof children === 'function' ? children(controls) : children}
    </div>
  )
}

/** Render a dismiss button that preserves dialog behavior. */
export function LightboxClose({ children, className, ...props }: JSX.IntrinsicElements['button']) {
  const { close } = useLightboxControls()
  const { classNames, unstyled, text } = useViewerContext()

  return (
    <Rounded.button
      cornerRadius={unstyled ? 0 : 6}
      type="button"
      {...props}
      onClick={(event) => {
        props.onClick?.(event)
        if (!event.defaultPrevented) {
          close()
        }
      }}
      className={partClass(!unstyled && styles.button, classNames?.button, className)}
    >
      {children ?? text.close}
    </Rounded.button>
  )
}

/** Place a selectable thumbnail strip whose indicator follows swipes. */
export function LightboxThumbnails({
  className,
  orientation,
  renderThumbnail,
  renderButton,
}: {
  className?: string
  orientation?: 'horizontal' | 'vertical'
  /** Replaces the contents of each thumbnail button. */
  renderThumbnail?: ComponentProps<typeof ThumbnailStrip>['renderThumbnail']
  /** Replaces the thumbnail button. Forward its props to the rendered button. */
  renderButton?: ComponentProps<typeof ThumbnailStrip>['renderButton']
} = {}) {
  const { uiHidden, media, index, interaction, onIndexChange, text, classNames, unstyled } =
    useViewerContext()

  return (
    <>
      {!uiHidden && media.length > 1 && (
        <ThumbnailStrip
          items={media}
          index={index}
          trackOffset={interaction.motion.trackOffset}
          viewportWidth={interaction.viewport.width}
          onSelect={onIndexChange}
          label={text.thumbnail}
          videoPlaceholder={text.videoPlaceholder}
          classNames={classNames}
          className={className}
          orientation={orientation}
          unstyled={unstyled}
          renderThumbnail={renderThumbnail}
          renderButton={renderButton}
        />
      )}
    </>
  )
}

/** Render the selected item's caption in the app's layout. */
export function LightboxCaption() {
  const { uiHidden, item, classNames } = useViewerContext()

  return (
    <>
      {!uiHidden && item?.caption != null && (
        <div className={partClass(styles.caption, classNames?.caption)}>{item.caption}</div>
      )}
    </>
  )
}

function DefaultControls({ renderControls }: Pick<LightboxProps, 'renderControls'>) {
  const { index, media, item, zoomLimit, text, classNames, unstyled } = useViewerContext()

  const buttonClass = partClass(!unstyled && styles.button, classNames?.button)

  return (
    <LightboxToolbar>
      {(controls) =>
        renderControls ? (
          renderControls(controls)
        ) : (
          <>
            <LightboxClose />
            <Rounded.button
              cornerRadius={unstyled ? 0 : 6}
              type="button"
              className={buttonClass}
              disabled={index <= 0}
              onClick={controls.previous}
            >
              {text.previous}
            </Rounded.button>
            <span aria-live="polite">{text.counter(index, media.length)}</span>
            <Rounded.button
              cornerRadius={unstyled ? 0 : 6}
              type="button"
              className={buttonClass}
              disabled={index >= media.length - 1}
              onClick={controls.next}
            >
              {text.next}
            </Rounded.button>
            <Rounded.button
              cornerRadius={unstyled ? 0 : 6}
              type="button"
              className={buttonClass}
              disabled={item?.type === 'video' || zoomLimit <= 1}
              onClick={controls.zoomIn}
            >
              {text.zoomIn}
            </Rounded.button>
            <Rounded.button
              cornerRadius={unstyled ? 0 : 6}
              type="button"
              className={buttonClass}
              disabled={item?.type === 'video' || zoomLimit <= 1}
              onClick={controls.zoomOut}
            >
              {text.zoomOut}
            </Rounded.button>
          </>
        )
      }
    </LightboxToolbar>
  )
}

function DefaultLightbox({ showThumbnails, renderControls, ...props }: LightboxProps) {
  return (
    <ViewerRoot {...props}>
      <LightboxBackdrop />
      <LightboxContent>
        <LightboxViewport>
          <LightboxMediaView />
        </LightboxViewport>
        <DefaultControls renderControls={renderControls} />
        {showThumbnails && <LightboxThumbnails />}
        <LightboxCaption />
      </LightboxContent>
    </ViewerRoot>
  )
}

/** Render the default controlled viewer, or use its parts to compose your own layout. */
export const Lightbox = Object.assign(DefaultLightbox, {
  Root: LightboxRoot,
  Trigger: LightboxTrigger,
  Backdrop: LightboxBackdrop,
  Content: LightboxContent,
  Viewport: LightboxViewport,
  Media: LightboxMediaView,
  Toolbar: LightboxToolbar,
  Close: LightboxClose,
  Thumbnails: LightboxThumbnails,
  Caption: LightboxCaption,
})

/** Bind modal focus, keyboard navigation and dismissal to a custom Focus.Scope. */
export function useLightboxContent(viewer: ReturnType<typeof useLightboxViewer>) {
  const { media, index, onIndexChange, finalFocusRef } = viewer

  const { morph, onOpenChange, triggerScroll, latestTrigger } = viewer
  const wasPresented = useRef(false)

  useEffect(() => {
    if (wasPresented.current && !morph.presented) {
      // Restoring focus to the opener can otherwise scroll away from the newly selected tile.
      const frame = requestAnimationFrame(() => {
        if (finalFocusRef) {
          finalFocusRef.current?.focus()
        } else if (triggerScroll) {
          latestTrigger.current?.(index)?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' })
        }
      })

      wasPresented.current = false
      return () => cancelAnimationFrame(frame)
    }

    wasPresented.current = morph.presented
  }, [morph.presented, finalFocusRef, index, triggerScroll, latestTrigger])

  const surface = useModalSurface(morph.presented)

  return {
    ref: surface,
    contain: true,
    autoFocus: true,
    restore: !finalFocusRef,
    role: 'dialog' as const,
    'aria-modal': true,
    onKeyDown: (event: import('react').KeyboardEvent<HTMLDivElement>) => {
      const target = event.target as HTMLElement | null

      if (
        event.defaultPrevented ||
        event.nativeEvent.isComposing ||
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

      if (event.key === 'Escape') {
        event.preventDefault()
        onOpenChange(false)
      } else if (event.key === 'ArrowLeft' && index > 0) {
        event.preventDefault()
        onIndexChange(index - 1)
      } else if (event.key === 'ArrowRight' && index < media.length - 1) {
        event.preventDefault()
        onIndexChange(index + 1)
      }
    },
  }
}
