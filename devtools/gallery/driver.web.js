import { join } from 'node:path'

// Sample only the interaction interval. Chrome's context video includes navigation and fixture setup.
async function record(page, directory) {
  const frames = []
  let stopped = false
  const start = performance.now()
  const loop = (async () => {
    while (!stopped) {
      const path = join(directory, frames.length + '.jpg')

      await page.screenshot({ path, type: 'jpeg', quality: 92 })
      frames.push(performance.now() - start)
      await Bun.sleep(40)
    }
  })()

  loop.catch(() => {})
  return async (output) => {
    stopped = true
    await loop
    if (!output) {
      return
    }

    // Short interactions can finish between samples. Always hold the settled result.
    await page.screenshot({
      path: join(directory, frames.length + '.jpg'),
      type: 'jpeg',
      quality: 92,
    })

    frames.push(performance.now() - start)

    const files = frames.map(
      (time, i) => 'file ' + i + '.jpg\nduration ' + ((frames[i + 1] ?? time + 750) - time) / 1000,
    )

    await Bun.write(
      join(directory, 'frames.txt'),
      [...files, 'file ' + (frames.length - 1) + '.jpg'].join('\n'),
    )

    const result = Bun.spawn(
      [
        'ffmpeg',
        '-loglevel',
        'error',
        '-f',
        'concat',
        '-i',
        'frames.txt',
        '-vf',
        'fps=25',
        '-pix_fmt',
        'yuv420p',
        '-c:v',
        'libx264',
        '-movflags',
        '+faststart',
        output,
      ],
      { cwd: directory, stderr: 'inherit' },
    )

    if (await result.exited) {
      throw new Error('Video encoding failed')
    }
  }
}

export async function replay(browser, entry, config, play, directory, output, interactive = false) {
  const origin = new URL(config.origin).origin

  if (!/^http:\/\/127\.0\.0\.1:\d+$/.test(origin)) {
    throw new Error('Use a loopback development server')
  }

  const context = await browser.newContext({
    serviceWorkers: 'block',
    locale: 'en-US',
    timezoneId: 'UTC',
    viewport: { width: 1440, height: 960 },
    colorScheme: entry.appearance,
  })

  let finish
  let scenarioRuntime

  try {
    const errors = []
    let fixture

    await context.routeWebSocket('**/*', () => {})
    await context.route('**/*', async (route) => {
      const request = route.request()
      const url = new URL(request.url())

      try {
        if (url.origin !== origin) {
          throw new Error('Blocked external request ' + url.hostname)
        }

        if (
          url.pathname === '/api' ||
          url.pathname.startsWith('/api/') ||
          request.method() !== 'GET'
        ) {
          const response = await fixture?.respond?.(request)

          if (!response) {
            throw new Error('Missing fixture for ' + request.method() + ' ' + url.pathname)
          }

          return await route.fulfill(response)
        }

        // Playwright can skip route handlers on redirects. Never follow them in the fixture client.
        const local = await route.fetch({ maxRedirects: 0 })

        if (local.status() >= 300 && local.status() < 400 && local.headers().location) {
          const destination = new URL(local.headers().location, url)

          if (destination.origin !== origin || /^\/api(?:\/|$)/.test(destination.pathname)) {
            throw new Error('Blocked redirect to ' + destination.hostname)
          }
        }

        await route.fulfill({ response: local })
      } catch (error) {
        errors.push(error)
        await route.abort().catch(() => {})
      }
    })

    const page = await context.newPage()

    page.setDefaultTimeout(10000)
    page.on('pageerror', (error) => errors.push(error))

    function find(target) {
      if ('button' in target) {
        return (
          target.region ? page.getByRole('region', { name: target.region, exact: true }) : page
        ).getByRole('button', { name: target.button, exact: true })
      }

      if ('text' in target) {
        return page.getByText(target.text, { exact: true })
      }

      return page.getByTestId(target.testId)
    }

    try {
      await play(entry, {
        async activate(id) {
          if (!config.scenarios) {
            throw new Error('Configure a scenario runtime for ' + id)
          }

          await config.scenarios.activate(id)
          scenarioRuntime = config.scenarios
        },
        async open(path) {
          fixture = await config.environment?.(entry.fixture)
          if (entry.fixture && !fixture) {
            throw new Error('Missing environment ' + entry.fixture)
          }

          await fixture?.prepare?.(page)

          const url = new URL(path, origin)

          if (url.origin !== origin || !(await page.goto(url.href))?.ok()) {
            throw new Error('Unable to open ' + path)
          }
        },
        async command(id) {
          if (!fixture?.command) {
            throw new Error('Missing command handler for ' + id)
          }

          await fixture.command(page, id)
        },
        wait: (target) => find(target).waitFor({ state: 'visible' }),
        tap: (target) => find(target).click(),
        async settle() {
          await page.evaluate(async () => {
            await document.fonts.ready
            await new Promise((resolve) =>
              requestAnimationFrame(() => requestAnimationFrame(resolve)),
            )
          })
        },
        async record() {
          if (output) {
            finish = await record(page, directory)
            await Bun.sleep(350)
          }
        },
      })

      if (interactive && !page.isClosed()) {
        await page.waitForEvent('close', { timeout: 0 })
      }

      if (finish) {
        const stop = finish

        finish = undefined
        await stop(output)
      } else if (output) {
        await page.screenshot({ path: output })
      }
    } finally {
      if (errors.length) {
        throw new Error([...new Set(errors.map(String))].join(', '))
      }
    }
  } finally {
    try {
      await finish?.()
    } finally {
      try {
        await context.close()
      } finally {
        await scenarioRuntime?.clear()
      }
    }
  }
}
