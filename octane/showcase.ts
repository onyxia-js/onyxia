import assert from 'node:assert/strict'
import { join } from 'node:path'
import { chromium } from 'playwright-core'

// Exercise the production build from a fresh tarball install. No dev server,
// workspace aliases or source imports should influence this test.
export async function verifyShowcase(root: string) {
  const app = (await import(join(root, 'dist/server/server.mjs'))).default
  const browser = await chromium.launch({ channel: 'chrome' })
  const server = Bun.serve({ hostname: '127.0.0.1', port: 0, fetch: app.fetch })

  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } })
    const errors: string[] = []

    page.on('pageerror', (e) => errors.push(e.message))
    page.setDefaultTimeout(5000)

    const text = (s: string) => page.getByText(s, { exact: true })
    const open = async (path: string, heading: string) => {
      const response = await page.goto(new URL(path, server.url).href)

      assert.equal(response?.status(), 200)
      assert((await response!.text()).includes(heading))
      await page
        .waitForFunction(() => document.documentElement.dataset.ready === 'true')
        .catch((error) => {
          assert.deepEqual(errors, [])
          throw error
        })

      await text(heading).waitFor()
    }

    await open('/', 'Component showcase')
    await page.getByRole('switch', { checked: false }).click()
    await text('Daily digest').click()
    await page.getByRole('checkbox', { checked: true }).waitFor()
    await text('2 of 2 enabled').waitFor()
    assert.equal(
      await text('2 of 2 enabled').evaluate((el) => getComputedStyle(el).backgroundColor),
      'rgb(182, 240, 223)',
    )

    await text('04 / Choices').click()

    const reset = page.getByRole('button', { name: 'Reset topics' })

    await reset.waitFor()
    assert(await reset.isDisabled())
    assert(await page.getByRole('radio', { name: 'Year' }).isDisabled())
    await text('Week').click()
    await text('SMS').click()
    await page.getByRole('checkbox', { name: 'News' }).check()
    await text('Week / SMS / 1 topic').waitFor()
    await text('50%').waitFor()
    await page.getByRole('checkbox', { name: 'Events' }).check()
    await text('100%').waitFor()
    await reset.focus()
    await page.keyboard.press('Enter')
    await text('Week / SMS / 0 topics').waitFor()
    await text('Back').click()
    await text('02 / Text editing').click()

    const title = page.getByRole('textbox', { name: 'Title' })
    const notes = page.getByRole('textbox', { name: 'Notes' })

    await title.fill('Trip')
    await notes.fill('North\nSouth')
    await text('Trip / 2 lines').waitFor()
    await text('Clear fields').click()
    await text('Untitled / 0 lines').waitFor()
    assert.equal(await title.inputValue(), '')
    assert.equal(await notes.inputValue(), '')
    await text('Back').click()
    await text('03 / Drag, filter and scroll').click()

    const input = page.getByRole('textbox', { name: 'Filter stops' })

    await input.fill('32')
    await text('1 of 32 stops').waitFor()
    await text('Stop 32').waitFor()
    await input.fill('xyz')
    await text('No matching stops').waitFor()
    await input.fill('')
    await text('32 of 32 stops').waitFor()
    assert.equal(await page.getByText(/^Stop \d+$/).count(), 32)

    const drag = text('Drag sideways')
    const box = await drag.boundingBox()

    assert(box)
    await page.mouse.move(box.x + 20, box.y + 20)
    await page.mouse.down()
    await page.mouse.move(box.x + 90, box.y + 20, { steps: 6 })
    assert((await drag.boundingBox())!.x > box.x + 50)
    await page.mouse.up()
    await page.waitForFunction(
      ([element, x]) => Math.abs(element!.getBoundingClientRect().x - x) < 1,
      [await drag.elementHandle(), box.x] as const,
    )

    await text('Stop 1').hover()
    await page.mouse.wheel(0, 300)
    await page.waitForFunction(
      (el) => el!.parentElement!.scrollTop > 0,
      await text('Stop 1').elementHandle(),
    )

    await open('/media', '07 / Media')
    await text('Check permissions').click()
    await page.getByText(/^Camera granted \/ Mic (undetermined|granted|denied) \/ idle$/).waitFor()
    await text('Haptic selection').click()
    await text('Selection sent').waitFor()
    await open('/gallery', '06 / Gallery')
    await page.getByRole('img', { name: 'Favorite' }).waitFor()
    await text('Image ready').waitFor()
    await text('Open dialog').click()
    await page.getByRole('dialog', { name: 'Details' }).waitFor()
    await page.keyboard.press('Escape')
    await page.getByRole('dialog').waitFor({ state: 'detached' })
    await text('Open sheet').click()
    await text('A bottom sheet').waitFor()
    await page.getByRole('button', { name: 'Close Actions' }).click()
    await page.getByRole('dialog').waitFor({ state: 'detached' })
    await open('/motion', '05 / Motion and lists')

    const target = text('Tap or drag')

    await target.click()
    await text('Tapped / Row 1').waitFor()

    const start = await target.boundingBox()

    assert(start)
    await page.mouse.move(start.x + 20, start.y + 20)
    await page.mouse.down()
    await page.mouse.move(start.x + 90, start.y + 20, { steps: 5 })
    await page.mouse.up()
    await text('Returned / Row 1').waitFor()

    const stations = page.getByText(/^Station [0-9]+$/)

    assert.equal(await stations.count(), 7)
    await text('Station 1').evaluate((el) => {
      el.parentElement!.scrollTop = 5200
    })

    await text('Station 101').waitFor()
    await text('Returned / Row 101').waitFor()
    assert((await stations.count()) <= 11)
    await text('Station 101').evaluate((el) => {
      el.parentElement!.scrollTop = el.parentElement!.scrollHeight
    })

    await text('Station 10000').waitFor()
    await text('Outer list').evaluate((el) => {
      el.parentElement!.scrollTop = 300
    })

    await text('Line 7').waitFor()
    await open('/edit', '02 / Text editing')
    await text('Back').click()
    await text('Component showcase').waitFor()
    assert.deepEqual(errors, [])
  } finally {
    server.stop(true)
    await browser.close()
  }
}
