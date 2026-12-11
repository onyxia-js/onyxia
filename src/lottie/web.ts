import { loadComposition } from 'onyxia/lottie/composition.js'
import type { AnimationItem } from 'lottie-web'
import type { LottieEngine, LottieFit } from 'onyxia/lottie/types.js'

// One's shared DOM types omit browser-only element creation.
interface BrowserHost {
  ownerDocument: { createElement(tag: 'div'): BrowserSurface }
  append(surface: BrowserSurface): void
}

interface BrowserSurface {
  style: { cssText: string }
  setAttribute(name: string, value: string): void
  querySelector(
    tag: 'svg',
  ): { setAttribute(name: string, value: string): void } | null
  remove(): void
}

const aspectRatio: Record<LottieFit, string> = {
  contain: 'xMidYMid meet',
  cover: 'xMidYMid slice',
  fill: 'none',
}

/** Browser SVG rendering engine backed by lottie-web, with expressions disabled. */
export const lottieWeb: LottieEngine<HTMLDivElement> = async ({
  host,
  source,
  signal,
  onEnded,
  onError,
  onProgress,
}) => {
  const browserHost = host as unknown as BrowserHost

  if (
    typeof browserHost.ownerDocument?.createElement !== 'function' ||
    typeof browserHost.append !== 'function'
  ) {
    throw new Error('The built-in Lottie renderer requires a browser DOM.')
  }

  const composition = await loadComposition(source, signal)
  const { default: lottie } = await import('lottie-web')

  signal.throwIfAborted()

  // Use a dedicated child so the caller can keep overlays or other siblings.
  const surface = browserHost.ownerDocument.createElement('div')

  surface.style.cssText =
    'width:100%;height:100%;overflow:hidden;pointer-events:none'

  surface.setAttribute('aria-hidden', 'true')
  browserHost.append(surface)

  let animation: AnimationItem | undefined
  function destroy() {
    try {
      animation?.destroy()
    } finally {
      surface.remove()
    }
  }

  try {
    const item = lottie.loadAnimation({
      container: surface as unknown as HTMLDivElement,
      renderer: 'svg',
      animationData: composition,
      autoplay: false,
      loop: false,
      rendererSettings: Object.assign(
        { preserveAspectRatio: aspectRatio.contain },
        { runExpressions: false },
      ),
    })

    animation = item
    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(
        () => finish(new Error('Lottie initialization timed out.')),
        10000,
      )

      const cancel = () => finish(signal.reason)
      const ready = () => finish()
      const fail = () =>
        finish(new Error('Lottie could not initialize the composition.'))

      function finish(error?: unknown) {
        clearTimeout(timer)
        signal.removeEventListener('abort', cancel)
        item.removeEventListener('DOMLoaded', ready)
        item.removeEventListener('data_failed', fail)
        item.removeEventListener('error', fail)
        if (error) {
          reject(error)
        } else {
          resolve()
        }
      }

      signal.addEventListener('abort', cancel, { once: true })
      item.addEventListener('DOMLoaded', ready)
      item.addEventListener('data_failed', fail)
      item.addEventListener('error', fail)
    })

    signal.throwIfAborted()
    item.addEventListener('error', () =>
      onError(new Error('Lottie failed while rendering a frame.')),
    )

    item.addEventListener('complete', onEnded)

    const lastFrame = item.totalFrames - 1

    item.addEventListener('drawnFrame', () =>
      onProgress(lastFrame > 0 ? item.currentRawFrame / lastFrame : 0),
    )

    return {
      duration: item.getDuration() * 1000,
      player: {
        configure({ fit, speed, loop }) {
          item.loop = loop
          item.setSpeed(speed)
          surface
            .querySelector('svg')
            ?.setAttribute('preserveAspectRatio', aspectRatio[fit])
        },
        play: () => item.play(),
        pause: () => item.pause(),
        seek(progress) {
          if (item.isPaused) {
            item.goToAndStop(progress * lastFrame, true)
          } else {
            item.goToAndPlay(progress * lastFrame, true)
          }
        },
        destroy,
      },
    }
  } catch (error) {
    destroy()
    throw error
  }
}
