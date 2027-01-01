import { useEffect, useRef, useState } from 'react'

// one/test's Chromium driver exposes tap and fill. Forward the other inputs to the
// focused control in the sandbox, leaving shortcut handling to the real panel.
export function WorkspaceInputs({
  rotateLogs,
  reorderSessions,
}: {
  rotateLogs?: () => void
  reorderSessions?: () => void
}) {
  const [focus, setFocus] = useState('')
  const [metrics, setMetrics] = useState('')

  const inputs = new URLSearchParams(window.location.search).get('inputs')

  const denyCopy = useRef<(() => void) | null>(null)
  const pendingRequests = useRef<((status: number) => void)[]>([])

  // An outside toolbar tap dismisses the color popup and commits on blur.
  useEffect(() => {
    if (inputs !== 'color-ime') {
      return
    }

    function compose(event: Event) {
      const input = event.target

      if (input instanceof HTMLInputElement && input.getAttribute('aria-label') === 'Color value') {
        queueMicrotask(() => {
          const allowed = input.dispatchEvent(
            new KeyboardEvent('keydown', {
              key: 'Enter',
              isComposing: true,
              bubbles: true,
              cancelable: true,
            }),
          )

          setMetrics(allowed ? 'Composing' : 'Prevented')
        })
      }
    }

    document.addEventListener('input', compose)
    return () => document.removeEventListener('input', compose)
  }, [inputs])

  useEffect(() => {
    if (inputs !== 'requests') {
      return
    }

    const original = window.fetch

    window.fetch = (url, init) => {
      if (String(url).startsWith('https://preview.invalid?')) {
        return new Promise((resolve) =>
          pendingRequests.current.push((status) => resolve(new Response(null, { status }))),
        )
      }

      return original(url, init)
    }

    return () => {
      window.fetch = original
    }
  }, [inputs])

  useEffect(() => {
    if (inputs !== 'clipboard' && inputs !== 'late-copy') {
      return
    }

    const clipboard = navigator.clipboard
    const write = clipboard.writeText
    let denied = true

    clipboard.writeText = async (text) => {
      if (denied) {
        denied = false
        if (inputs === 'late-copy') {
          await new Promise<void>((resolve) => {
            denyCopy.current = resolve
          })
        }

        throw new DOMException('Clipboard unavailable', 'NotAllowedError')
      }

      setMetrics(text)
    }

    return () => {
      clipboard.writeText = write
    }
  }, [inputs])

  useEffect(() => {
    if (inputs !== 'menu') {
      return
    }

    // A tap can scroll an offscreen option into view. Check the popup before picking one.
    function checkPopup(event: MouseEvent) {
      const trigger = event.target instanceof Element && event.target.closest('[role="combobox"]')

      if (trigger) {
        requestAnimationFrame(() => {
          measureVisibility(
            document.getElementById(trigger.getAttribute('aria-controls') ?? ''),
            'Menu',
          )
        })
      }
    }

    document.addEventListener('click', checkPopup, true)
    return () => document.removeEventListener('click', checkPopup, true)
  }, [inputs])

  if (inputs === null) {
    return null
  }

  function key(key: string, modifier?: 'ctrl' | 'meta' | 'composition' | 'shift' | 'ctrlShift') {
    const target = document.activeElement
    const options = {
      key,
      isComposing: modifier === 'composition',
      ctrlKey: modifier === 'ctrl' || modifier === 'ctrlShift',
      metaKey: modifier === 'meta',
      shiftKey: modifier === 'shift' || modifier === 'ctrlShift',
      bubbles: true,
    }

    target?.dispatchEvent(new KeyboardEvent('keydown', { ...options, cancelable: true }))
    target?.dispatchEvent(new KeyboardEvent('keyup', options))

    readFocus()

    const active = document.activeElement

    if (key === 'f' && active instanceof HTMLInputElement) {
      setMetrics(active.value.slice(active.selectionStart ?? 0, active.selectionEnd ?? 0))
    }
  }

  function readFocus() {
    const active = document.activeElement

    setFocus(
      active?.getAttribute('aria-label') ??
        (active instanceof HTMLButtonElement ? active.innerText : ''),
    )
  }

  function lastRecord(type: 'click' | 'dblclick') {
    const rows = document.querySelectorAll('[aria-label="Log viewer"] button[aria-pressed]')

    rows[rows.length - 1]?.dispatchEvent(
      new MouseEvent(type, { bubbles: true, shiftKey: type === 'click' }),
    )
  }

  // The Chromium driver exposes text and roles but no computed styles.
  function measurePanel() {
    if (inputs === 'broken') {
      const alert = document.querySelector('[role="group"] [role="alert"]')
      const frame = alert?.closest('[role="group"]')

      setMetrics(frame && frame.scrollWidth <= frame.clientWidth ? 'Fits' : 'Clipped')
      return
    }

    if (inputs === 'compare') {
      const caption = document.querySelector('button[aria-label^="Inspect "][aria-pressed="true"]')

      const card = caption?.closest('section') ?? null

      // Measure inside the stage, independent of the test toolbar above the preview.
      measureVisibility(card, caption?.getAttribute('aria-label') ?? 'Missing', card?.parentElement)

      return
    }

    if (inputs === 'session') {
      const trigger = document.querySelector<HTMLButtonElement>('button[aria-label="App session"]')
      const platform = trigger?.querySelector('[data-testid="active-session-name"] > :last-child')

      setMetrics(
        trigger &&
          platform &&
          platform.clientWidth > 0 &&
          platform.scrollWidth <= platform.clientWidth &&
          trigger.scrollWidth <= trigger.clientWidth &&
          trigger.clientHeight <= 26
          ? 'Session visible'
          : 'Clipped',
      )

      return
    }

    if (inputs === 'switches') {
      const toggle = document.querySelector('[role="switch"][aria-checked="true"]')
      const name = toggle?.getAttribute('aria-label')
      const revert = document.querySelector(`button[aria-label="Revert ${name}"]`)

      if (toggle && revert) {
        const gap = revert.getBoundingClientRect().left - toggle.getBoundingClientRect().right

        setMetrics(gap >= 0 && gap <= 10 ? 'Aligned' : 'Gap ' + gap)
      }

      return
    }

    if (inputs === 'action-icons') {
      const icons = Array.from(
        document.querySelectorAll('button[aria-label^="Run "], button[aria-label^="Configure "]'),
      )
        .filter((button) => button.getAttribute('aria-label')?.includes(', '))
        .map((button) => button.querySelector('svg')?.getAttribute('data-icon'))
        .filter(Boolean)

      setMetrics(icons.sort().join(' '))
      return
    }

    if (inputs === 'search') {
      const field = document.querySelector<HTMLInputElement>('input[aria-label="Search"]')

      setMetrics(field && field.scrollWidth <= field.clientWidth ? 'Fits' : 'Clipped')
      return
    }

    if (inputs === 'toolbar') {
      const bar = document.querySelector('main header')
      const title = bar?.querySelector('strong')
      const search = bar?.querySelector('input')

      if (!bar || !title) {
        setMetrics('No toolbar')
        return
      }

      const circles = [...bar.querySelectorAll('button')].every(
        (button) =>
          button.clientWidth === button.clientHeight &&
          getComputedStyle(button).borderRadius === '50%',
      )

      const fits =
        title.clientHeight <= 24 &&
        title.scrollWidth <= title.clientWidth &&
        bar.scrollWidth <= bar.clientWidth &&
        bar.clientHeight <= (search ? 60 : 26) &&
        (!search || search.clientWidth >= 200) &&
        circles

      setMetrics(fits ? 'Fits' : 'Clipped')
      return
    }

    if (inputs === 'short-gallery') {
      const shell = document.querySelector('main')
      const image = shell?.querySelector('article img')

      if (!shell || !image) {
        setMetrics('Missing screenshot')
        return
      }

      const panel = shell.getBoundingClientRect()
      const bounds = image.getBoundingClientRect()
      const fits =
        bounds.height >= 90 &&
        bounds.top >= panel.top &&
        bounds.bottom <= panel.bottom + 1 &&
        shell.scrollHeight <= shell.clientHeight

      setMetrics(fits ? (shell.querySelector('nav') ? 'Thumbnail fits' : 'Details fit') : 'Clipped')
      return
    }

    if (inputs === 'gallery-scroll') {
      const shell = document.querySelector('main')
      const grid = shell?.querySelector('section')
      const search = shell?.querySelector<HTMLInputElement>('input[aria-label="Search captures"]')
      const cards = grid?.querySelectorAll('article')

      if (!shell || !grid || !search || !cards?.length) {
        setMetrics('Missing catalog')
        return
      }

      const panel = shell.getBoundingClientRect()
      const field = search.getBoundingClientRect()
      const card = cards[search.value ? 0 : cards.length - 1].getBoundingClientRect()
      const fits =
        panel.height <= window.innerHeight &&
        field.top >= panel.top &&
        card.top >= field.bottom &&
        card.bottom <= panel.bottom + 1

      setMetrics(fits ? (search.value ? 'First match' : 'Last capture') : 'Clipped')
      return
    }

    if (inputs === 'gallery') {
      const image = document.querySelector<HTMLImageElement>('main article img')
      const shell = image?.closest('main')

      if (!image?.naturalWidth || !shell) {
        setMetrics('Image unavailable')
        return
      }

      const bounds = image.getBoundingClientRect()
      const panel = shell.getBoundingClientRect()
      const viewport = image.closest('[data-fit-width]')

      if (viewport) {
        const fullWidth =
          Math.abs(bounds.width - viewport.clientWidth) <= 1 &&
          Math.abs(bounds.width / bounds.height - image.naturalWidth / image.naturalHeight) <
            0.01 &&
          viewport.scrollHeight > viewport.clientHeight &&
          panel.height <= window.innerHeight &&
          shell.scrollHeight <= shell.clientHeight

        setMetrics(fullWidth ? 'Full width' : 'Clipped')
        return
      }

      const fits =
        bounds.top >= panel.top &&
        bounds.bottom <= panel.bottom &&
        bounds.height > 200 &&
        panel.height <= window.innerHeight &&
        shell.scrollWidth <= shell.clientWidth &&
        shell.scrollHeight <= shell.clientHeight

      setMetrics(fits ? 'Fits' : 'Clipped')
      return
    }

    if (inputs === 'layout') {
      const panel = document.querySelector('[role="tabpanel"]:not([hidden])')

      if (!panel) {
        setMetrics('No active panel')
        return
      }

      const overflow = [panel, ...panel.querySelectorAll('*')].filter(
        (element) => element.clientWidth > 0 && element.scrollWidth > element.clientWidth + 1,
      )

      setMetrics(overflow.length ? overflow.map((el) => el.localName).join(', ') : 'Fits')
      return
    }

    // Check actual button bounds as well as the radius. A wide pill fails this check.
    for (const button of document.querySelectorAll('button')) {
      if (button.textContent?.trim() || !button.querySelector('svg[data-icon]')) {
        continue
      }

      const { width, height } = button.getBoundingClientRect()

      if (!width || !height) {
        continue
      }

      const style = getComputedStyle(button)

      if (width !== height || style.borderRadius !== '50%') {
        setMetrics('Not circular: ' + button.getAttribute('aria-label'))
        return
      }
    }

    if (inputs === 'long-list') {
      const nav = document.querySelector('nav[aria-label="Components"]')
      const selected = nav?.querySelector('button[aria-pressed="true"]') ?? null

      measureVisibility(selected, selected?.textContent ?? 'Missing', nav)
      return
    }

    if (inputs === 'action-names') {
      const heading = document.querySelector('[data-testid="preview-heading-actions"]')
      const controls = heading?.parentElement
      const icon = heading?.nextElementSibling?.querySelector('svg')

      setMetrics(
        controls &&
          controls.scrollWidth <= controls.clientWidth &&
          icon?.getBoundingClientRect().width
          ? 'Actions fit'
          : 'Clipped',
      )

      return
    }

    if (inputs === 'names') {
      const nav = document.querySelector('nav[aria-label="Components"]')
      const captions = document.querySelectorAll('button[aria-label^="Inspect "]')
      const stage = captions[0]?.closest('section')?.parentElement

      const title = document.querySelector('aside[aria-label="Inspector"] header > span')
      const fits =
        nav &&
        stage &&
        title &&
        [nav, ...nav.querySelectorAll('button, h2'), stage, ...captions, title].every(
          (element) => element.scrollWidth <= element.clientWidth + 1,
        )

      setMetrics(fits ? 'Names fit' : 'Clipped')
      return
    }

    if (inputs === 'preview-keys') {
      const items = document.querySelectorAll<HTMLButtonElement>(
        'nav[aria-label="Components"] button',
      )

      setMetrics(String(Array.from(items).filter((item) => item.tabIndex === 0).length))
      return
    }

    if (inputs === 'log-keys') {
      const rows = document.querySelectorAll<HTMLButtonElement>(
        '[aria-label="Log viewer"] button[aria-pressed]',
      )

      setMetrics(
        Array.from(rows)
          .filter((row) => row.tabIndex === 0)
          .map((row) => row.getAttribute('aria-label'))
          .join(', '),
      )

      return
    }

    if (inputs === 'log-tools') {
      const search = document.querySelector<HTMLInputElement>('input[aria-label="Find in logs"]')

      const clear = document.querySelector('button[aria-label="Clear logs"]')
      const compact = clear && clear.clientWidth === clear.clientHeight

      setMetrics(compact && search && search.clientWidth >= 100 ? 'Fits' : 'Clipped')
      return
    }

    const video = document.querySelector('video')
    const mute = document.querySelector('[data-video-control="mute"]')

    if (video && inputs === 'playback') {
      const retry = document.querySelector('[data-video-control="retry"]')

      if (retry) {
        setMetrics(
          video.clientHeight === 0 && !mute?.clientWidth && retry.clientWidth > 0
            ? 'Compact retry'
            : 'Inactive controls',
        )

        return
      }

      setMetrics(video.paused ? 'Paused at ' + video.currentTime : 'Playing')
      return
    }

    if (video && mute) {
      const icons = Array.from(
        document.querySelectorAll('[data-video-control] svg[aria-hidden="true"]'),
        (icon) => icon.getAttribute('data-icon'),
      )

      setMetrics(
        `Muted ${video.muted}, pressed ${mute.getAttribute('aria-pressed')}, ${icons.join(' ')}`,
      )

      return
    }

    const fields = document.querySelectorAll(
      '[role="tabpanel"] textarea, [role="tabpanel"] input:not([type="range"], [type="checkbox"]), [role="tabpanel"] button[role="combobox"]',
    )

    const sizes = new Set<string>()

    for (const field of fields) {
      const { height } = field.getBoundingClientRect()

      if (height) {
        const label = field.querySelector('span')

        if (
          label &&
          (label.scrollWidth > label.clientWidth ||
            label.scrollHeight > label.clientHeight ||
            label.clientHeight > height)
        ) {
          sizes.add('clipped')
        }

        sizes.add(`${field.localName} ${height}/${getComputedStyle(field).fontSize}`)
      }
    }

    const replays = document.querySelectorAll('button[aria-label^="Replay "] svg[data-icon="play"]')

    if (replays.length) {
      sizes.add(`replay icons ${replays.length}`)
    }

    const tab = document.querySelector('[role="tab"][aria-selected="true"]')

    if (tab) {
      const style = getComputedStyle(tab)

      sizes.add(`tab ${style.borderWidth} ${getComputedStyle(tab, '::before').content}`)
    }

    setMetrics([...sizes].sort().join(', '))
  }

  function measureVisibility(element: Element | null, label: string, root?: Element | null) {
    if (!element) {
      return
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        observer.disconnect()
        setMetrics(label + (entry.intersectionRatio >= 0.99 ? ' visible' : ' clipped'))
      },
      { root },
    )

    observer.observe(element)
  }

  function measureStatus() {
    const status = document.querySelector('[role="tabpanel"] [role="status"]')

    measureVisibility(
      status,
      'Status',
      inputs === 'result' ? status?.closest('[role="tabpanel"]') : undefined,
    )
  }

  // Separate toolbar taps would dismiss the open list on outside pointer down.
  async function choiceKeys(...keys: string[]) {
    for (const name of keys) {
      key(name)
      await Promise.resolve()
    }
  }

  return (
    <div onMouseDown={(event) => event.preventDefault()}>
      {['Enter', 'Escape', 'ArrowDown', 'ArrowUp', 'ArrowLeft', 'ArrowRight', 'End', 'Home'].map(
        (name) => (
          <button key={name} onClick={() => key(name)}>
            {name}
          </button>
        ),
      )}
      {['a', 'c', 'f'].map((name) => (
        <button key={name} onClick={() => key(name, 'ctrl')}>
          Ctrl+{name}
        </button>
      ))}
      {inputs === 'session' && reorderSessions && (
        <button
          onClick={async () => {
            document.querySelector<HTMLButtonElement>('button[aria-label="App session"]')?.focus()
            await choiceKeys('ArrowDown', 'End')
            reorderSessions()
            await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))

            const first = document.querySelector('[role="menuitem"]')

            setMetrics(first?.getAttribute('aria-label') ?? 'Menu closed')
            key('Enter')
          }}
        >
          Reorder before Enter
        </button>
      )}
      {inputs === 'session' && (
        <button
          onClick={() => {
            document.querySelector<HTMLButtonElement>('button[aria-label="App session"]')?.focus()
            void choiceKeys('ArrowDown', 'w', 'Enter')
          }}
        >
          ArrowDown, W, Enter
        </button>
      )}
      {inputs === 'clipboard' && rotateLogs && <button onClick={rotateLogs}>Rotate logs</button>}
      {inputs === 'log-keys' && (
        <>
          <button onClick={() => key('A', 'ctrlShift')}>Ctrl+Shift+A</button>
          <button onClick={() => key('C', 'ctrlShift')}>Ctrl+Shift+C</button>
          <button onClick={() => key('ArrowDown', 'shift')}>Shift+Down</button>
          <button onClick={() => key('ArrowUp', 'shift')}>Shift+Up</button>
        </>
      )}
      {inputs === 'ime' && (
        <>
          <button onClick={() => key('Enter', 'shift')}>Shift+Enter</button>
          <button onClick={() => key('Enter', 'composition')}>IME Enter</button>
          <button onClick={() => key('Escape', 'composition')}>IME Escape</button>
        </>
      )}
      <button onClick={() => key('f', 'meta')}>Cmd+f</button>
      {inputs === 'requests' && (
        <>
          <button onClick={() => pendingRequests.current.shift()?.(500)}>Reject request</button>
          <button onClick={() => pendingRequests.current.shift()?.(204)}>Complete request</button>
        </>
      )}
      {inputs === 'late-copy' && (
        <button onClick={() => denyCopy.current?.()}>Deny first copy</button>
      )}
      {inputs === 'repeat' && (
        <button
          onClick={() => {
            if (document.activeElement instanceof HTMLButtonElement) {
              document.activeElement.click()
            }
          }}
        >
          Activate focused button
        </button>
      )}
      <button onClick={readFocus}>Read focus</button>
      <button onClick={measureStatus}>Check status</button>
      <button
        onClick={() => {
          const width = document.querySelector<HTMLInputElement>('input[aria-label="Width"]')

          if (width) {
            const style = getComputedStyle(width)

            setMetrics(`Width ${width.value || 'empty'} · ${style.height} · ${style.appearance}`)
          }
        }}
      >
        Read width
      </button>
      <button
        onClick={() => {
          document
            .querySelector<HTMLButtonElement>('[role="tabpanel"]:not([hidden]) footer button')
            ?.focus()

          key('Escape')
        }}
      >
        Escape from footer
      </button>
      <button onClick={measurePanel}>Measure panel</button>
      <button onClick={() => choiceKeys('ArrowDown', 'End', 'Escape')}>
        ArrowDown, End, Escape
      </button>
      <button onClick={() => choiceKeys('ArrowDown', 'End', 'Enter')}>ArrowDown, End, Enter</button>
      <button onClick={() => choiceKeys('2', 'Enter')}>2, Enter</button>
      <button onClick={() => choiceKeys('A', 'u', 'Enter')}>Au, Enter</button>
      <button onClick={() => lastRecord('click')}>Extend selection</button>
      <button onClick={() => lastRecord('dblclick')}>Show context</button>
      <output data-testid="focus">{focus}</output>
      <output data-testid="panel-metrics">{metrics}</output>
    </div>
  )
}
