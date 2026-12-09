import { expect, test } from '@playwright/test'

async function chooseTextFile(
  page,
  bytes = Buffer.from('attachment fixture'),
  name = 'attachment.txt',
) {
  const choose = page.getByRole('button', { name: 'Choose file', exact: true })
  const upload = { name, mimeType: 'text/plain', buffer: bytes }
  if (page.context().browser()?.browserType().name() === 'firefox') {
    // Firefox's headless chooser can emit cancel before Playwright fills a detached input.
    await page.evaluate(() => {
      const click = HTMLInputElement.prototype.click
      HTMLInputElement.prototype.click = function () {
        if (this.type !== 'file') {
          click.call(this)
          return
        }
        HTMLInputElement.prototype.click = click
        this.hidden = true
        this.dataset.testid = 'file-picker-input'
        this.addEventListener('change', () => this.remove(), { once: true })
        document.body.append(this)
      }
    })
    await choose.click()
    await page.getByTestId('file-picker-input').setInputFiles(upload)
    return
  }

  const chooser = page.waitForEvent('filechooser')
  await choose.click()
  await (await chooser).setFiles(upload)
}

test('picker reads bounded bytes and hands them to the browser download manager', async ({ page }) => {
  await page.goto('/files')
  await chooseTextFile(page, Buffer.alloc(5 * 1024 * 1024 + 1), 'oversized.txt')
  await expect(page.getByRole('status')).toHaveText('The file exceeds 5 MiB.')

  await chooseTextFile(page)
  await expect(page.getByRole('status')).toHaveText(
    'Read attachment.txt (18 bytes). Temporary attachment released.',
  )

  const requested = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Download', exact: true }).click()
  const download = await requested
  expect(download.suggestedFilename()).toBe('attachment.txt')
  const chunks = []

  for await (const chunk of await download.createReadStream()) {
    chunks.push(chunk)
  }

  expect(Buffer.concat(chunks).toString()).toBe('attachment fixture')
})

test('dismissing the browser file picker leaves the previous attachment available', async ({ page }) => {
  await page.goto('/files')
  await chooseTextFile(page)
  await expect(page.getByRole('button', { name: 'Download', exact: true })).toBeEnabled()

  await page.evaluate(() => {
    const click = HTMLInputElement.prototype.click
    HTMLInputElement.prototype.click = function () {
      if (this.type === 'file') {
        queueMicrotask(() => this.dispatchEvent(new Event('cancel')))
      } else {
        click.call(this)
      }
    }
  })

  await page.getByRole('button', { name: 'Choose file', exact: true }).click()
  await expect(page.getByRole('status')).toHaveText('Selection cancelled.')
  await expect(page.getByRole('button', { name: 'Download', exact: true })).toBeEnabled()
})

test('app-private storage can reopen a file after the temporary attachment was released', async ({
  page,
  browserName,
  playwright,
  baseURL,
}) => {
  // A persistent WebKit profile provides OPFS. Its ephemeral context rejects getDirectory.
  const persistent = browserName === 'webkit'
    ? await playwright.webkit.launchPersistentContext('', { baseURL })
    : undefined
  const filesPage = persistent?.pages()[0] ?? page

  try {
    await filesPage.goto('/files')
    await chooseTextFile(filesPage)
    const status = filesPage.getByRole('status')
    await expect(status).toContainText('Temporary attachment released.')
    await filesPage.getByRole('button', { name: 'Keep in app' }).click()
    await expect(status).toHaveText('Stored attachment.txt (18 bytes) in app-private storage.')
    await filesPage.getByRole('button', { name: 'Reopen last copy' }).click()
    await expect(status).toHaveText('Reopened attachment.txt (18 bytes, text/plain).')
    await filesPage.getByRole('button', { name: 'Remove last copy' }).click()
    await expect(status).toHaveText('Stored copy removed.')
    await expect(filesPage.getByRole('button', { name: 'Reopen last copy' })).toHaveCount(0)
  } finally {
    await persistent?.close()
  }
})

test('controlled file input keeps the current selection after a rejected drop', async ({ page }) => {
  await page.goto('/files-input')
  const field = page.getByRole('button', { name: 'Choose files', exact: true }).locator('..')
  await expect(field.getByText('or drop here')).toBeVisible()

  const drop = async (name, type) => {
    const dataTransfer = await page.evaluateHandle(({ name, type }) => {
      const transfer = new DataTransfer()
      transfer.items.add(new File(['fixture'], name, { type }))
      return transfer
    }, { name, type })

    try {
      await field.dispatchEvent('drop', { dataTransfer })
    } finally {
      await dataTransfer.dispose()
    }
  }

  await drop('accepted.txt', 'text/plain')
  await expect(field.getByText('accepted.txt')).toBeVisible()
  await expect(page.getByRole('link', { name: 'Open selected file' })).toBeVisible()
  await drop('rejected.bin', 'application/octet-stream')
  await expect(field.getByRole('status')).toHaveText('A selected file type is unavailable for this field.')
  await expect(field.getByText('accepted.txt')).toBeVisible()
  await field.getByRole('button', { name: 'Clear selection' }).click()
  await expect(field.getByText('accepted.txt')).toHaveCount(0)
  await expect(page.getByRole('link', { name: 'Open selected file' })).toHaveCount(0)
})

test('sandbox offers file intake when the browser refuses app-private storage', async ({ page }) => {
  await page.addInitScript(() => {
    const getDirectory = async () => {
      document.documentElement.dataset.storageProbe = 'denied'
      throw new DOMException('Storage blocked by browser policy', 'SecurityError')
    }
    Object.defineProperty(navigator.storage, 'getDirectory', { value: getDirectory })
  })

  await page.goto('/files')
  await expect(page.locator('html')).toHaveAttribute('data-storage-probe', 'denied')
  await expect(page.getByRole('button', { name: 'Keep in app' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Choose and keep' })).toHaveCount(0)
  await chooseTextFile(page)
  await expect(page.getByRole('status')).toContainText('Temporary attachment released.')
})
