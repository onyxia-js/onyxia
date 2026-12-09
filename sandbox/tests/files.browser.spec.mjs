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
  await page.addInitScript(() => {
    Object.defineProperty(window, 'showSaveFilePicker', { configurable: true, value: undefined })
  })
  await page.goto('/files')
  await chooseTextFile(page, Buffer.alloc(5 * 1024 * 1024 + 1), 'oversized.txt')
  await expect(page.getByRole('status')).toHaveText('The file exceeds 5 MiB.')

  await page.evaluate(() => {
    const click = HTMLInputElement.prototype.click
    HTMLInputElement.prototype.click = function () {
      if (this.type !== 'file') return click.call(this)
      HTMLInputElement.prototype.click = click
      const files = new DataTransfer()
      files.items.add(new File(['attachment fixture'], 'my\\attachment.txt', { type: 'text/plain' }))
      this.files = files.files
      queueMicrotask(() => this.dispatchEvent(new Event('change')))
    }
  })
  await page.getByRole('button', { name: 'Choose file', exact: true }).click()
  await expect(page.getByRole('status')).toHaveText(
    'Read my\\attachment.txt (18 bytes). Temporary attachment released.',
  )

  await expect(page.getByRole('button', { name: 'Save as', exact: true })).toHaveCount(0)
  const downloadButton = page.getByRole('button', { name: 'Download', exact: true })
  await expect(downloadButton).toHaveAccessibleDescription('Your browser chooses where downloads are saved.')
  const requested = page.waitForEvent('download')
  await downloadButton.click()
  const download = await requested
  expect(download.suggestedFilename()).toBe('my_attachment.txt')
  const chunks = []

  for await (const chunk of await download.createReadStream()) {
    chunks.push(chunk)
  }

  expect(Buffer.concat(chunks).toString()).toBe('attachment fixture')
})

test('dismissing or failing to open the browser file picker leaves the previous attachment available', async ({ page }) => {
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
  await page.evaluate(() => {
    const click = HTMLInputElement.prototype.click
    HTMLInputElement.prototype.click = function () {
      if (this.type === 'file') throw new DOMException('Picker blocked', 'SecurityError')
      return click.call(this)
    }
  })
  await page.getByRole('button', { name: 'Choose file', exact: true }).click()
  await expect(page.getByRole('status')).toHaveText('The file picker could not open. Try again.')
  await expect(page.getByRole('button', { name: 'Download', exact: true })).toBeEnabled()
})

// A persistent WebKit profile provides OPFS. Its ephemeral context rejects getDirectory.
async function withStoragePage({ page, browserName, playwright, baseURL }, use) {
  const persistent = browserName === 'webkit'
    ? await playwright.webkit.launchPersistentContext('', { baseURL })
    : undefined

  try {
    await use(persistent?.pages()[0] ?? page)
  } finally {
    await persistent?.close()
  }
}

async function storedFileInventory(page) {
  return page.evaluate(async () => {
    const root = await navigator.storage.getDirectory()
    let directory
    try {
      const documents = await root.getDirectoryHandle('documents')
      directory = await documents.getDirectoryHandle('onyxia-files')
    } catch (error) {
      if (error.name === 'NotFoundError') return {}
      throw error
    }

    const files = {}
    for await (const [name, entry] of directory.entries()) {
      files[name] = (await entry.getFile()).size
    }
    return files
  })
}

test('private storage rolls back cancelled writes and allows retrying a cancelled reopen', async ({
  page,
  browserName,
  playwright,
  baseURL,
}) => {
  await withStoragePage({ page, browserName, playwright, baseURL }, async (filesPage) => {
    await filesPage.goto('/files')
    const baseline = await storedFileInventory(filesPage)
    const anotherTab = await filesPage.context().newPage()
    await anotherTab.goto('/files')
    const inventoryButton = anotherTab.getByRole('button', { name: 'List stored copies' })
    const otherStatus = anotherTab.getByRole('status')
    const countLabel = (count) => `Found ${count} stored ${count === 1 ? 'copy' : 'copies'}.`
    await chooseTextFile(filesPage)
    const status = filesPage.getByRole('status')
    await expect(status).toContainText('Temporary attachment released.')
    await filesPage.evaluate(() => {
      const storage = navigator.storage
      const getDirectory = storage.getDirectory
      storage.getDirectory = async () => {
        throw new DOMException('Storage access was revoked', 'SecurityError')
      }
      window.restoreStorageAccess = () => { storage.getDirectory = getDirectory }
    })
    await filesPage.getByRole('button', { name: 'Keep in app' }).click()
    await expect(status).toHaveText('App-private storage could not save the file.')
    await filesPage.evaluate(() => window.restoreStorageAccess())
    expect(await storedFileInventory(filesPage)).toEqual(baseline)

    await filesPage.evaluate(() => {
      const prototype = FileSystemFileHandle.prototype
      const createWritable = prototype.createWritable
      prototype.createWritable = async function () {
        prototype.createWritable = createWritable
        const writer = await createWritable.call(this)
        await new Promise((resolve) => { window.resumeStoredWrite = resolve })
        return writer
      }
    })
    await filesPage.getByRole('button', { name: 'Keep in app' }).click()
    await filesPage.waitForFunction(() => typeof window.resumeStoredWrite === 'function')
    const staged = Object.keys(await storedFileInventory(anotherTab))
      .filter((name) => /^[0-9a-f-]{36}$/i.test(name) && !(name in baseline))
    expect(staged).toHaveLength(1)
    await inventoryButton.click()
    await expect(otherStatus).toHaveText(countLabel(Object.keys(baseline).length))
    await filesPage.getByRole('button', { name: 'Cancel operation' }).click()
    await filesPage.evaluate(() => window.resumeStoredWrite())
    await expect(status).toHaveText('Storage cancelled.')
    expect(await storedFileInventory(filesPage)).toEqual(baseline)

    await filesPage.evaluate(() => {
      const prototype = FileSystemFileHandle.prototype
      const createWritable = prototype.createWritable
      prototype.createWritable = async function () {
        prototype.createWritable = createWritable
        const target = this.name
        const writer = await createWritable.call(this)
        return {
          async write(bytes) {
            await writer.write(bytes)
            const directoryPrototype = FileSystemDirectoryHandle.prototype
            const remove = directoryPrototype.removeEntry
            directoryPrototype.removeEntry = async function (name, options) {
              if (name === target) {
                directoryPrototype.removeEntry = remove
                await remove.call(this, name)
              }
              return remove.call(this, name, options)
            }
            throw new DOMException('Storage quota simulated', 'QuotaExceededError')
          },
          close: () => writer.close(),
          abort: () => writer.abort(),
        }
      }
    })
    await filesPage.getByRole('button', { name: 'Keep in app' }).click()
    await expect(status).toHaveText('App-private storage could not save the file.')
    expect(await storedFileInventory(filesPage)).toEqual(baseline)

    await filesPage.getByRole('button', { name: 'Keep in app' }).click()
    await expect(status).toHaveText('Stored attachment.txt (18 bytes) in app-private storage.')
    const inventory = await storedFileInventory(filesPage)
    const id = Object.keys(inventory).find((name) => !(name in baseline))
    const lockName = `onyxia:files:opfs://one/documents/onyxia-files/${id}`
    await inventoryButton.click()
    await expect(otherStatus).toHaveText(countLabel(Object.keys(baseline).length + 1))

    await filesPage.evaluate(() => {
      const prototype = FileSystemFileHandle.prototype
      const getFile = prototype.getFile
      const createObjectURL = URL.createObjectURL
      window.reopenUrlsCreated = 0
      URL.createObjectURL = (blob) => {
        window.reopenUrlsCreated++
        return createObjectURL(blob)
      }
      window.restoreReopenUrls = () => { URL.createObjectURL = createObjectURL }
      prototype.getFile = async function () {
        prototype.getFile = getFile
        await new Promise((resolve) => { window.resumeStoredReopen = resolve })
        return getFile.call(this)
      }
    })
    await filesPage.getByRole('button', { name: 'Reopen last copy' }).click()
    await filesPage.waitForFunction(() => typeof window.resumeStoredReopen === 'function')
    expect(await anotherTab.evaluate((name) =>
      navigator.locks.request(name, { ifAvailable: true }, (lock) => Boolean(lock)),
    lockName)).toBe(false)
    await filesPage.getByRole('button', { name: 'Cancel operation' }).click()
    await filesPage.evaluate(() => window.resumeStoredReopen())
    await expect(status).toHaveText('Reopen cancelled.')
    expect(await filesPage.evaluate(() => {
      window.restoreReopenUrls()
      return window.reopenUrlsCreated
    })).toBe(0)
    expect(await anotherTab.evaluate((name) =>
      navigator.locks.request(name, { ifAvailable: true }, (lock) => Boolean(lock)),
    lockName)).toBe(true)

    await filesPage.getByRole('button', { name: 'Reopen last copy' }).click()
    await expect(status).toHaveText('Reopened attachment.txt (18 bytes, text/plain).')
    await anotherTab.evaluate((name) => {
      window.readingStoredFile = false
      window.otherStoredRead = navigator.locks.request(name, { mode: 'shared' }, async () => {
        window.readingStoredFile = true
        await new Promise((resolve) => { window.releaseStoredFile = resolve })
      })
    }, lockName)
    await anotherTab.waitForFunction(() => window.readingStoredFile)
    await filesPage.getByRole('button', { name: 'Remove last copy' }).click()
    await expect(status).toHaveText('The stored copy is still in use.')
    await anotherTab.evaluate(async () => {
      window.releaseStoredFile()
      await window.otherStoredRead
    })
    await anotherTab.close()

    await filesPage.getByRole('button', { name: 'Remove last copy' }).click()
    await expect(status).toHaveText('Stored copy removed.')
    await expect(filesPage.getByRole('button', { name: 'Reopen last copy' })).toHaveCount(0)
  })
})

test('the app reopens a stored copy after reloading and forgets a removed record', async ({
  page,
  browserName,
  playwright,
  baseURL,
}) => {
  await withStoragePage({ page, browserName, playwright, baseURL }, async (filesPage) => {
    await filesPage.goto('/files')
    const baseline = await storedFileInventory(filesPage)
    await chooseTextFile(filesPage, Buffer.from('persisted content'), 'persisted.txt')
    await filesPage.getByRole('button', { name: 'Keep in app' }).click()
    const status = filesPage.getByRole('status')
    await expect(status).toHaveText('Stored persisted.txt (17 bytes) in app-private storage.')

    await filesPage.reload()
    const reopen = filesPage.getByRole('button', { name: 'Reopen last copy' })
    await reopen.click()
    await expect(status).toHaveText('Reopened persisted.txt (17 bytes, text/plain).')

    const requested = filesPage.waitForEvent('download')
    await filesPage.getByRole('button', { name: 'Download', exact: true }).click()
    const download = await requested
    const chunks = []
    for await (const chunk of await download.createReadStream()) {
      chunks.push(chunk)
    }
    expect(Buffer.concat(chunks).toString()).toBe('persisted content')

    await filesPage.getByRole('button', { name: 'Remove last copy' }).click()
    await expect(status).toHaveText('Stored copy removed.')
    await filesPage.reload()
    await expect(filesPage.getByRole('button', { name: 'Choose and keep' })).toBeVisible()
    await expect(reopen).toHaveCount(0)
    expect(await storedFileInventory(filesPage)).toEqual(baseline)
  })
})

test('a saved copy can be recovered after record persistence fails', async ({
  page,
  browserName,
  playwright,
  baseURL,
}) => {
  await withStoragePage({ page, browserName, playwright, baseURL }, async (filesPage) => {
    await filesPage.addInitScript(() => {
      const setItem = Storage.prototype.setItem
      Storage.prototype.setItem = function (key, value) {
        if (key.endsWith('onyxia.sandbox.files.last-copy')) {
          throw new DOMException('Record storage full', 'QuotaExceededError')
        }
        return setItem.call(this, key, value)
      }
    })
    await filesPage.goto('/files')
    const baseline = await storedFileInventory(filesPage)
    await chooseTextFile(filesPage, Buffer.from('committed'), 'record-failure.txt')
    await filesPage.getByRole('button', { name: 'Keep in app' }).click()
    const status = filesPage.getByRole('status')
    await expect(status).toHaveText('Stored record-failure.txt (9 bytes) in app-private storage. The record could not be saved for the next launch.')

    await filesPage.getByRole('button', { name: 'Reopen last copy' }).click()
    await expect(status).toHaveText('Reopened record-failure.txt (9 bytes, text/plain).')
    const inventory = await storedFileInventory(filesPage)
    const [id] = Object.keys(inventory).filter((entry) => !(entry in baseline))
    expect(id).toBeTruthy()

    await filesPage.reload()
    await filesPage.getByRole('button', { name: 'List stored copies' }).click()
    await filesPage.getByRole('button', { name: `Reopen copy ${id}` }).click()
    await expect(status).toHaveText(`Reopened ${id} (9 bytes).`)

    const requested = filesPage.waitForEvent('download')
    await filesPage.getByRole('button', { name: 'Download', exact: true }).click()
    const download = await requested
    const chunks = []
    for await (const chunk of await download.createReadStream()) chunks.push(chunk)
    expect(Buffer.concat(chunks).toString()).toBe('committed')

    await filesPage.getByRole('button', { name: 'Remove last copy' }).click()
    await expect(status).toHaveText('Stored copy removed.')
    expect(await storedFileInventory(filesPage)).toEqual(baseline)
  })
})

test('removing a copy already removed outside the app reports it missing', async ({
  page,
  browserName,
  playwright,
  baseURL,
}) => {
  await withStoragePage({ page, browserName, playwright, baseURL }, async (filesPage) => {
    await filesPage.goto('/files')
    const baseline = await storedFileInventory(filesPage)
    await chooseTextFile(filesPage)
    await filesPage.getByRole('button', { name: 'Keep in app' }).click()
    const status = filesPage.getByRole('status')
    await expect(status).toHaveText('Stored attachment.txt (18 bytes) in app-private storage.')

    const inventory = await storedFileInventory(filesPage)
    const [id] = Object.keys(inventory).filter((entry) => !(entry in baseline))
    expect(id).toBeTruthy()
    await filesPage.evaluate((target) => {
      const remove = FileSystemDirectoryHandle.prototype.removeEntry
      FileSystemDirectoryHandle.prototype.removeEntry = async function (name, options) {
        if (name === target) {
          FileSystemDirectoryHandle.prototype.removeEntry = remove
          await remove.call(this, name, options)
        }
        return remove.call(this, name, options)
      }
    }, id)

    const remove = filesPage.getByRole('button', { name: 'Remove last copy' })
    await remove.click()
    await expect(status).toHaveText('The stored file is missing.')
    await expect(remove).toHaveCount(0)
    expect(await storedFileInventory(filesPage)).toEqual(baseline)
  })
})

test('removing a stored copy preserves a directory that replaced the file', async ({
  page,
  browserName,
  playwright,
  baseURL,
}) => {
  await withStoragePage({ page, browserName, playwright, baseURL }, async (filesPage) => {
    await filesPage.goto('/files')
    const baseline = await storedFileInventory(filesPage)
    await chooseTextFile(filesPage)
    await filesPage.getByRole('button', { name: 'Keep in app' }).click()
    const status = filesPage.getByRole('status')
    await expect(status).toHaveText('Stored attachment.txt (18 bytes) in app-private storage.')

    const inventory = await storedFileInventory(filesPage)
    const [id] = Object.keys(inventory).filter((entry) => !(entry in baseline))
    expect(id).toBeTruthy()
    await filesPage.evaluate((target) => {
      const remove = FileSystemDirectoryHandle.prototype.removeEntry
      FileSystemDirectoryHandle.prototype.removeEntry = async function (name, options) {
        if (name === target) {
          FileSystemDirectoryHandle.prototype.removeEntry = remove
          await remove.call(this, name)
          const directory = await this.getDirectoryHandle(name, { create: true })
          const marker = await directory.getFileHandle('keep.txt', { create: true })
          const writer = await marker.createWritable()
          await writer.write('preserve this file')
          await writer.close()
        }
        return remove.call(this, name, options)
      }
    }, id)

    const remove = filesPage.getByRole('button', { name: 'Remove last copy' })
    await remove.click()
    await expect(remove).toBeEnabled()
    await expect(status).not.toHaveText('Stored copy removed.')
    const data = await filesPage.evaluate(async (target) => {
      const root = await navigator.storage.getDirectory()
      const documents = await root.getDirectoryHandle('documents')
      const copies = await documents.getDirectoryHandle('onyxia-files')
      const directory = await copies.getDirectoryHandle(target)
      const marker = await directory.getFileHandle('keep.txt')
      const content = await (await marker.getFile()).text()
      await copies.removeEntry(target, { recursive: true })
      return content
    }, id)
    expect(data).toBe('preserve this file')
    expect(await storedFileInventory(filesPage)).toEqual(baseline)
  })
})

test('removing an older copy in another tab preserves the latest saved record', async ({
  page,
  browserName,
  playwright,
  baseURL,
}) => {
  await withStoragePage({ page, browserName, playwright, baseURL }, async (olderTab) => {
    await olderTab.goto('/files')
    const baseline = await storedFileInventory(olderTab)
    await chooseTextFile(olderTab, Buffer.from('old'), 'old.txt')
    await olderTab.getByRole('button', { name: 'Keep in app' }).click()
    await expect(olderTab.getByRole('status')).toHaveText('Stored old.txt (3 bytes) in app-private storage.')

    const newerTab = await olderTab.context().newPage()
    try {
      await newerTab.goto('/files')
      await chooseTextFile(newerTab, Buffer.from('new'), 'new.txt')
      await newerTab.getByRole('button', { name: 'Keep in app' }).click()
      await expect(newerTab.getByRole('status')).toHaveText('Stored new.txt (3 bytes) in app-private storage.')

      await olderTab.getByRole('button', { name: 'Remove last copy' }).click()
      await expect(olderTab.getByRole('status')).toHaveText('Stored copy removed.')

      await newerTab.reload()
      await newerTab.getByRole('button', { name: 'Reopen last copy' }).click()
      await expect(newerTab.getByRole('status')).toHaveText('Reopened new.txt (3 bytes, text/plain).')

      await newerTab.getByRole('button', { name: 'Remove last copy' }).click()
      await expect(newerTab.getByRole('status')).toHaveText('Stored copy removed.')
      expect(await storedFileInventory(newerTab)).toEqual(baseline)
    } finally {
      await newerTab.close()
    }
  })
})

test('Choose and keep bounds actual bytes when the picker omits the size', async ({
  page,
  browserName,
  playwright,
  baseURL,
}) => {
  await withStoragePage({ page, browserName, playwright, baseURL }, async (filesPage) => {
    await filesPage.goto('/files')
    const baseline = await storedFileInventory(filesPage)
    const status = filesPage.getByRole('status')
    const choose = filesPage.getByRole('button', { name: 'Choose and keep' })

    for (const size of [5 * 1024 * 1024 + 1, 3]) {
      await filesPage.evaluate((size) => {
        const click = HTMLInputElement.prototype.click
        HTMLInputElement.prototype.click = function () {
          if (this.type !== 'file') return click.call(this)
          HTMLInputElement.prototype.click = click
          const file = new File([new Uint8Array(size)], 'unknown.txt', { type: 'text/plain' })
          const transfer = new DataTransfer()
          transfer.items.add(file)
          const files = transfer.files
          Object.defineProperty(files[0], 'size', { value: undefined })
          Object.defineProperty(this, 'files', { value: files })
          queueMicrotask(() => this.dispatchEvent(new Event('change')))
        }
      }, size)
      await choose.click()
      await expect(status).toHaveText(size === 3
        ? 'Stored unknown.txt (3 bytes) in app-private storage.'
        : 'The file exceeds 5 MiB.')
    }

    const inventory = await storedFileInventory(filesPage)
    expect(Object.entries(inventory).filter(([name]) => !(name in baseline)).map(([, size]) => size)).toEqual([3])
    await filesPage.getByRole('button', { name: 'Remove last copy' }).click()
    await expect(status).toHaveText('Stored copy removed.')
    expect(await storedFileInventory(filesPage)).toEqual(baseline)
  })
})

test('the controlled input downloads the selected file when save confirmation is unavailable', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'showSaveFilePicker', { configurable: true, value: undefined })
  })
  await page.goto('/files-input')
  const field = page.getByRole('button', { name: 'Choose attachments', exact: true }).locator('..')
  await expect(field.getByText('or drop PDFs and text files here')).toBeVisible()
  const dataTransfer = await page.evaluateHandle(() => {
    const transfer = new DataTransfer()
    transfer.items.add(new File(['selected bytes'], 'selected.txt', { type: 'text/plain' }))
    return transfer
  })
  try {
    await field.dispatchEvent('drop', { dataTransfer })
  } finally {
    await dataTransfer.dispose()
  }

  await expect(page.getByRole('button', { name: 'Save selected file as' })).toHaveCount(0)
  const download = page.getByRole('button', { name: 'Download selected file' })
  await expect(download).toHaveAccessibleDescription('Your browser chooses where downloads are saved.')
  const requested = page.waitForEvent('download')
  await download.click()
  const result = await requested
  expect(result.suggestedFilename()).toBe('selected.txt')
  const chunks = []
  for await (const chunk of await result.createReadStream()) {
    chunks.push(chunk)
  }
  expect(Buffer.concat(chunks).toString()).toBe('selected bytes')
})

test('controlled file input only claims file drags', async ({ page }) => {
  await page.goto('/files-input')
  const field = page.getByRole('button', { name: 'Choose attachments', exact: true }).locator('..')
  await expect(field.getByText('or drop PDFs and text files here')).toBeVisible()

  const cancelled = await field.evaluate((element) => {
    const text = new DataTransfer()
    text.setData('text/plain', 'example')
    text.setData('text/uri-list', 'https://example.com/')
    const files = new DataTransfer()
    files.items.add(new File(['fixture'], 'claimed.txt', { type: 'text/plain' }))

    function isCancelled(type, dataTransfer) {
      return !element.dispatchEvent(new DragEvent(type, {
        bubbles: true,
        cancelable: true,
        dataTransfer,
      }))
    }

    return [
      isCancelled('dragover', text),
      isCancelled('drop', text),
      isCancelled('dragover', files),
      isCancelled('drop', files),
    ]
  })

  expect(cancelled).toEqual([false, false, true, true])
  await expect(field.getByText('claimed.txt')).toBeVisible()
})

test('controlled file input announces custom feedback and keeps the previous selection', async ({ page }) => {
  await page.goto('/files-input')
  const field = page.getByRole('button', { name: 'Choose attachments', exact: true }).locator('..')
  await expect(field.getByText('or drop PDFs and text files here')).toBeVisible()
  await expect(field.getByRole('status')).toBeEmpty()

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
  await drop('rejected.txt', 'application/octet-stream')
  await expect(field.getByRole('status')).toHaveText('Choose a PDF or plain text file.')
  await drop('wrong-extension.bin', 'text/plain')
  await expect(field.getByRole('status')).toHaveText('A selected file has an unsupported extension.')
  await expect(field.getByText('accepted.txt')).toBeVisible()
  await field.getByRole('button', { name: 'Clear attachments' }).click()
  await expect(field.getByText('accepted.txt')).toHaveCount(0)
  await expect(page.getByRole('link', { name: 'Open selected file' })).toHaveCount(0)
})

test('replacing and unmounting a preview releases its last attachment URL', async ({ page }) => {
  await page.goto('/files-input')
  const choose = page.getByRole('button', { name: 'Choose attachments', exact: true })
  const preview = page.getByRole('link', { name: 'Open selected file' })
  await expect(choose).toBeEnabled()

  async function replace(name, text) {
    const transfer = await page.evaluateHandle(({ name, text }) => {
      const dataTransfer = new DataTransfer()
      dataTransfer.items.add(new File([text], name, { type: 'text/plain' }))
      return dataTransfer
    }, { name, text })
    try {
      await choose.locator('..').dispatchEvent('drop', { dataTransfer: transfer })
      await expect(choose.locator('..').getByText(name)).toBeVisible()
      await expect(preview).toHaveAttribute('href', /^blob:/)
      return await preview.getAttribute('href')
    } finally {
      await transfer.dispose()
    }
  }
  const readPreview = (uri) => page.evaluate(async (url) => {
    try {
      return await (await fetch(url)).text()
    } catch {
      return null
    }
  }, uri)

  const first = await replace('original.txt', 'first preview')
  expect(await readPreview(first)).toBe('first preview')
  const second = await replace('replacement.txt', 'second preview')
  expect(second).not.toBe(first)
  expect(await readPreview(second)).toBe('second preview')
  await expect.poll(() => readPreview(first)).toBeNull()

  await page.evaluate(() => { window.previewLifetimeMarker = true })
  await page.getByRole('link', { name: 'File attachments', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'File attachments' })).toBeVisible()
  expect(await page.evaluate(() => window.previewLifetimeMarker)).toBe(true)
  await expect.poll(() => readPreview(second)).toBeNull()
})

test('the files example reads a bounded byte range from the entered offset', async ({ page }) => {
  await page.goto('/files-input')
  const choose = page.getByRole('button', { name: 'Choose attachments', exact: true })
  await expect(choose).toBeEnabled()
  const transfer = await page.evaluateHandle(() => {
    const data = new DataTransfer()
    data.items.add(new File([Uint8Array.of(0, 127, 128, 255)], 'range.txt', { type: 'text/plain' }))
    return data
  })
  try {
    await choose.locator('..').dispatchEvent('drop', { dataTransfer: transfer })
  } finally {
    await transfer.dispose()
  }

  const offset = page.getByRole('textbox', { name: 'Byte offset' })
  const read = page.getByRole('button', { name: 'Read up to 16 bytes' })
  await offset.fill('2')
  await read.click()
  await expect(page.getByText('Read 2 bytes at offset 2. 80 ff', { exact: true })).toBeVisible()
  await offset.fill('4')
  await read.click()
  await expect(page.getByText('No bytes at offset 4.', { exact: true })).toBeVisible()
  await offset.fill('-1')
  await read.click()
  await expect(page.getByText('Enter a valid nonnegative byte offset.', { exact: true })).toBeVisible()
})

async function folderDrop(page) {
  return page.evaluateHandle(() => {
    const transfer = new DataTransfer()
    transfer.items.add(new File([], 'folder.txt', { type: 'text/plain' }))
    transfer.items.add(new File(['valid'], 'new.txt', { type: 'text/plain' }))
    const getEntry = DataTransferItem.prototype.webkitGetAsEntry
    DataTransferItem.prototype.webkitGetAsEntry = function () {
      return this.getAsFile()?.name === 'folder.txt'
        ? { isDirectory: true }
        : getEntry?.call(this) ?? null
    }
    return transfer
  })
}

test('pasting files uses attachment limits and leaves ordinary text paste untouched', async ({ page }) => {
  await page.goto('/files-input')
  const choose = page.getByRole('button', { name: 'Choose attachments', exact: true })
  await expect(choose).toBeEnabled()
  const field = choose.locator('..')
  const preview = page.getByRole('link', { name: 'Open selected file' })

  async function paste(name, type) {
    return choose.evaluate((button, { name, type }) => {
      const transfer = new DataTransfer()
      if (name) {
        transfer.items.add(new File(['clipboard fixture'], name, { type }))
      } else {
        transfer.setData('text/plain', 'ordinary text')
      }
      const event = new Event('paste', { bubbles: true, cancelable: true })
      Object.defineProperty(event, 'clipboardData', { value: transfer })
      return !button.dispatchEvent(event)
    }, { name, type })
  }

  await choose.focus()
  expect(await paste()).toBe(false)
  expect(await paste('clipboard.txt', 'text/plain')).toBe(true)
  await expect(field.getByText('clipboard.txt')).toBeVisible()
  const uri = await preview.getAttribute('href')
  expect(await paste('blocked.bin', 'application/octet-stream')).toBe(true)
  await expect(field.getByRole('status')).toHaveText('Choose a PDF or plain text file.')
  await expect(preview).toHaveAttribute('href', uri)
  expect(await paste()).toBe(false)
  await expect(field.getByText('clipboard.txt')).toBeVisible()
})

test('append mode enforces limits across existing and incoming attachments', async ({ page }) => {
  await page.goto('/files-input')
  await page.evaluate(() => {
    const revoke = URL.revokeObjectURL
    window.appendReleases = 0
    URL.revokeObjectURL = (uri) => {
      window.appendReleases++
      revoke.call(URL, uri)
    }
  })
  await page.getByRole('checkbox', { name: 'Add to selection' }).check()
  await page.getByRole('checkbox', { name: 'Use sample picker' }).check()
  const choose = page.getByRole('button', { name: 'Choose attachments', exact: true })
  const field = choose.locator('..')
  await choose.click()
  await expect(field.getByRole('button', { name: 'Remove sample.txt' })).toBeVisible()

  async function drop(names, size = 1) {
    const data = await page.evaluateHandle(({ names, size }) => {
      const transfer = new DataTransfer()
      for (const name of names) {
        transfer.items.add(new File([new Uint8Array(size)], name, { type: 'text/plain' }))
      }
      return transfer
    }, { names, size })
    await field.dispatchEvent('drop', { dataTransfer: data })
    await data.dispose()
  }

  await drop(['other.txt'])
  await expect(field.getByRole('button', { name: 'Remove other.txt' })).toBeVisible()
  await drop(['near-limit.txt'], 5 * 1024 * 1024)
  await expect(field.getByRole('status')).toHaveText('The selection exceeds the combined size limit.')
  await drop(['third.txt'])
  await expect(field.getByRole('button', { name: 'Remove third.txt' })).toBeVisible()
  await drop(['fourth.txt'])
  await expect(field.getByRole('status')).toHaveText('Too many files selected.')
  await expect.poll(() => page.evaluate(() => window.appendReleases)).toBe(2)
  await field.getByRole('button', { name: 'Remove other.txt' }).press('Enter')
  await expect(field.getByRole('button', { name: 'Remove third.txt' })).toBeFocused()
  await expect(field.getByRole('button', { name: 'Remove other.txt' })).toHaveCount(0)
  await expect.poll(() => page.evaluate(() => window.appendReleases)).toBe(3)
  await drop(['fourth.txt'])
  await expect(field.getByRole('button', { name: 'Remove fourth.txt' })).toBeVisible()
  await expect(field.getByRole('button', { name: 'Remove sample.txt' })).toBeVisible()
  await expect(field.getByRole('button', { name: 'Remove third.txt' })).toBeVisible()
  await field.getByRole('button', { name: 'Remove fourth.txt' }).press('Enter')
  await expect(field.getByRole('button', { name: 'Remove third.txt' })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(field.getByRole('button', { name: 'Remove sample.txt' })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(choose).toBeFocused()
})

test('dropping a folder preserves the controlled file selection', async ({ page }) => {
  await page.goto('/files-input')
  const choose = page.getByRole('button', { name: 'Choose attachments', exact: true })
  const field = choose.locator('..')
  await expect(choose).toBeEnabled()

  const selected = await page.evaluateHandle(() => {
    const transfer = new DataTransfer()
    transfer.items.add(new File([], 'empty.txt', { type: 'text/plain' }))
    return transfer
  })
  await field.dispatchEvent('drop', { dataTransfer: selected })
  await selected.dispose()
  const preview = page.getByRole('link', { name: 'Open selected file' })
  await expect(preview).toBeVisible()
  const existingUri = await preview.getAttribute('href')

  const mixed = await folderDrop(page)
  await field.dispatchEvent('drop', { dataTransfer: mixed })
  await mixed.dispose()
  await expect(field.getByRole('status')).toHaveText('Folders cannot be attached. Choose individual files.')
  await expect(preview).toHaveAttribute('href', existingUri)
  await expect(field.getByText('new.txt')).toHaveCount(0)
})

test('the standalone drop zone rejects a mixed folder and file drop', async ({ page }) => {
  await page.goto('/files-drop')
  const input = page.getByLabel('Choose files')
  await expect(input).toBeEnabled()
  const mixed = await folderDrop(page)
  await page.getByRole('region', { name: 'Drop files' }).dispatchEvent('drop', { dataTransfer: mixed })
  await mixed.dispose()
  await expect(page.getByRole('status')).toHaveText('Folders cannot be attached. Choose individual files.')
  await input.setInputFiles({
    name: 'upload.txt',
    mimeType: 'text/plain',
    buffer: Buffer.from('abc'),
  })
  await expect(page.getByRole('status')).toHaveText('Read 1 file (3 bytes).')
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

test('save-as confirms commits and preserves the destination on cancellation or failure', async ({
  page,
  browserName,
  playwright,
  baseURL,
}) => {
  await withStoragePage({ page, browserName, playwright, baseURL }, async (filesPage) => {
    await filesPage.addInitScript(() => {
      Object.defineProperty(window, 'showSaveFilePicker', {
        configurable: true,
        value: async ({ suggestedName, types }) => {
          window.savePickerTypes = types
          if (window.dismissSavePicker) throw window.dismissSavePicker
          if (window.failSavePicker) throw new DOMException('Save picker is blocked', 'SecurityError')
          if (window.holdSavePicker) {
            await new Promise((resolve) => { window.finishSavePicker = resolve })
          }
          const directory = await navigator.storage.getDirectory()
          const file = await directory.getFileHandle(suggestedName, { create: true })
          return {
            async createWritable() {
              if (window.holdSaveOpen) {
                await new Promise((resolve) => { window.finishSaveOpen = resolve })
                throw new DOMException('Permission revoked during writer setup', 'NotAllowedError')
              }
              window.saveWritersOpened = (window.saveWritersOpened ?? 0) + 1
              const output = await file.createWritable()
              return {
                async write(bytes) {
                  await output.write(bytes)
                  if (window.holdSaveWrite) {
                    await new Promise((resolve) => { window.finishSaveWrite = resolve })
                  }
                },
                close: () => {
                  if (window.failSaveCommit) throw new DOMException('Storage is full', 'QuotaExceededError')
                  return output.close()
                },
                abort: () => output.abort(),
              }
            },
          }
        },
      })
    })

    await filesPage.goto('/files')
    await chooseTextFile(filesPage)
    const save = filesPage.getByRole('button', { name: 'Save as', exact: true })
    const status = filesPage.getByRole('status')
    const savedText = () => filesPage.evaluate(async () => {
      const directory = await navigator.storage.getDirectory()
      const handle = await directory.getFileHandle('attachment.txt')
      return (await handle.getFile()).text()
    })

    await save.click()
    await expect(status).toHaveText('File saved.')
    expect(await savedText()).toBe('attachment fixture')
    expect(await filesPage.evaluate(() => window.savePickerTypes)).toEqual([{ accept: { 'text/plain': ['.txt'] } }])

    const crossRealm = await filesPage.evaluate(() => {
      const frame = document.createElement('iframe')
      document.body.append(frame)
      window.dismissSavePicker = new frame.contentWindow.DOMException('Dismissed', 'AbortError')
      frame.remove()
      return !(window.dismissSavePicker instanceof Error)
    })
    expect(crossRealm).toBe(true)
    await save.click()
    await expect(status).toHaveText('Save cancelled.')
    expect(await savedText()).toBe('attachment fixture')
    await filesPage.evaluate(() => { delete window.dismissSavePicker })

    await filesPage.evaluate(() => { window.failSavePicker = true })
    await save.click()
    await expect(status).toHaveText('The file could not be saved. Try again.')
    expect(await savedText()).toBe('attachment fixture')
    await filesPage.evaluate(() => { window.failSavePicker = false })

    await chooseTextFile(filesPage, Buffer.from('discard this update'))
    await filesPage.evaluate(() => { window.holdSavePicker = true })
    await save.click()
    await filesPage.waitForFunction(() => typeof window.finishSavePicker === 'function')
    await filesPage.getByRole('button', { name: 'Cancel operation' }).click()
    await expect(save).toBeDisabled()
    await filesPage.evaluate(() => {
      window.holdSavePicker = false
      window.finishSavePicker()
    })
    await expect(status).toHaveText('Save cancelled.')
    await expect(save).toBeEnabled()
    expect(await savedText()).toBe('attachment fixture')
    expect(await filesPage.evaluate(() => window.saveWritersOpened)).toBe(1)

    await filesPage.evaluate(() => { window.holdSaveOpen = true })
    await save.click()
    await filesPage.waitForFunction(() => typeof window.finishSaveOpen === 'function')
    await filesPage.getByRole('button', { name: 'Cancel operation' }).click()
    await filesPage.evaluate(() => {
      window.holdSaveOpen = false
      window.finishSaveOpen()
    })
    await expect(status).toHaveText('Save cancelled.')
    expect(await savedText()).toBe('attachment fixture')
    expect(await filesPage.evaluate(() => window.saveWritersOpened)).toBe(1)

    await filesPage.evaluate(() => { window.holdSaveWrite = true })
    await save.click()
    await filesPage.waitForFunction(() => typeof window.finishSaveWrite === 'function')
    await expect(status).toHaveText('Choosing a save destination…')
    await filesPage.getByRole('button', { name: 'Cancel operation' }).click()
    await filesPage.evaluate(() => window.finishSaveWrite())
    await expect(status).toHaveText('Save cancelled.')
    expect(await savedText()).toBe('attachment fixture')

    await filesPage.evaluate(() => {
      window.holdSaveWrite = false
      window.failSaveCommit = true
    })
    await save.click()
    await expect(status).toHaveText('The file could not be saved. Try again.')
    expect(await savedText()).toBe('attachment fixture')

    await filesPage.evaluate(() => { window.failSaveCommit = false })
    await save.click()
    await expect(status).toHaveText('File saved.')
    expect(await savedText()).toBe('discard this update')
  })
})

for (const change of ['changing the MIME policy', 'clearing the controlled value', 'switching the picker backend']) {
  test(`${change} discards and releases a late picker result`, async ({ page }) => {
    await page.goto('/files-input')
    const choose = page.getByRole('button', { name: 'Choose attachments', exact: true })
    await expect(choose).toBeEnabled()
    const current = await page.evaluateHandle(() => {
      const transfer = new DataTransfer()
      transfer.items.add(new File(['prior fixture'], 'current.pdf', { type: 'application/pdf' }))
      return transfer
    })
    await choose.locator('..').dispatchEvent('drop', { dataTransfer: current })
    await current.dispose()
    const preview = page.getByRole('link', { name: 'Open selected file' })
    await expect(preview).toBeVisible()
    const currentUri = await preview.getAttribute('href')

    await page.evaluate(() => {
      const click = HTMLInputElement.prototype.click
      const revoke = URL.revokeObjectURL
      window.releasedPickerFiles = 0
      URL.revokeObjectURL = (uri) => {
        window.releasedPickerFiles++
        revoke.call(URL, uri)
      }
      HTMLInputElement.prototype.click = function () {
        if (this.type !== 'file') {
          click.call(this)
          return
        }
        this.hidden = true
        this.dataset.testid = 'delayed-picker'
        this.addEventListener('change', () => this.remove(), { once: true })
        document.body.append(this)
      }
    })

    await choose.click()
    await expect(choose).toBeDisabled()
    const clearing = change === 'clearing the controlled value'
    if (clearing) {
      await page.getByRole('button', { name: 'Clear attachments' }).click()
      await expect(preview).toHaveCount(0)
    } else {
      const option = change === 'switching the picker backend' ? 'Use sample picker' : 'PDFs only'
      await page.getByRole('checkbox', { name: option }).check()
    }
    await page.getByTestId('delayed-picker').setInputFiles({
      name: 'old-policy.txt',
      mimeType: 'text/plain',
      buffer: Buffer.from('fixture'),
    })

    await expect(choose).toBeEnabled()
    await expect(page.getByText('old-policy.txt')).toHaveCount(0)
    if (clearing) {
      await expect(preview).toHaveCount(0)
    } else {
      await expect(preview).toHaveAttribute('href', currentUri)
    }
    expect(await page.evaluate(() => window.releasedPickerFiles)).toBe(clearing ? 2 : 1)
  })
}

test('a delayed picker failure updates feedback only for the current selection policy', async ({ page }) => {
  await page.goto('/files-input')
  const choose = page.getByRole('button', { name: 'Choose attachments', exact: true })
  await expect(choose).toBeEnabled()
  const status = choose.locator('..').getByRole('status')

  await page.evaluate(() => {
    HTMLInputElement.prototype.click = function () {
      this.hidden = true
      this.dataset.testid = 'delayed-picker-failure'
      this.addEventListener('change', () => this.remove(), { once: true })
      document.body.append(this)
    }
    URL.createObjectURL = () => {
      throw new Error('Could not create a file reference')
    }
  })

  const failSelection = () => page.getByTestId('delayed-picker-failure').setInputFiles({
    name: 'fixture.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from('fixture'),
  })

  await choose.click()
  await expect(choose).toBeDisabled()
  await page.getByRole('checkbox', { name: 'PDFs only' }).check()
  await failSelection()
  await expect(choose).toBeEnabled()
  await expect(status).toBeEmpty()

  await choose.click()
  await failSelection()
  await expect(choose).toBeEnabled()
  await expect(status).toHaveText('Could not select files.')
})

test('a lost temporary attachment asks the user to choose again', async ({ page }) => {
  await page.addInitScript(() => {
    const create = URL.createObjectURL
    URL.createObjectURL = (file) => {
      const uri = create.call(URL, file)
      if (file.name === 'evicted.txt') URL.revokeObjectURL(uri)
      return uri
    }
  })

  await page.goto('/files')
  await chooseTextFile(page, Buffer.from('lost'), 'evicted.txt')
  const status = page.getByRole('status')
  await expect(status).toHaveText('The attachment could not be read. Choose it again.')
  await chooseTextFile(page)
  await expect(status).toHaveText('Read attachment.txt (18 bytes). Temporary attachment released.')
})

test('clearing a streamed sample removes its temporary file even if URL revocation fails', async ({
  page,
  browserName,
  playwright,
  baseURL,
}) => {
  await withStoragePage({ page, browserName, playwright, baseURL }, async (filesPage) => {
    await filesPage.goto('/files-input')
    const inventory = () => filesPage.evaluate(async () => {
      const root = await navigator.storage.getDirectory()
      const directory = await root.getDirectoryHandle('onyxia-temporary-attachments', { create: true })
      const names = []
      for await (const name of directory.keys()) names.push(name)
      return names.sort()
    })

    const baseline = await inventory()
    await filesPage.getByRole('checkbox', { name: 'Use sample picker' }).check()
    const choose = filesPage.getByRole('button', { name: 'Choose attachments', exact: true })
    await choose.click()
    await expect(choose.locator('..').getByText('sample.txt')).toBeVisible()
    expect(await inventory()).toHaveLength(baseline.length + 1)

    await filesPage.evaluate(() => {
      const revoke = URL.revokeObjectURL
      window.failedRevocations = []
      URL.revokeObjectURL = (uri) => {
        window.failedRevocations.push(uri)
        throw new Error('Injected URL revocation failure')
      }
      window.restoreRevocation = () => {
        URL.revokeObjectURL = revoke
        for (const uri of window.failedRevocations) revoke(uri)
      }
    })

    try {
      await filesPage.getByRole('button', { name: 'Clear attachments' }).click()
      await expect.poll(inventory).toEqual(baseline)
      expect(await filesPage.evaluate(() => window.failedRevocations)).toEqual([
        expect.stringMatching(/^blob:/),
      ])
    } finally {
      await filesPage.evaluate(() => window.restoreRevocation())
    }
  })
})

test('custom picker results obey the field policy and rejected files are released', async ({ page }) => {
  await page.addInitScript(() => {
    const revoke = URL.revokeObjectURL
    window.releasedSampleFiles = 0
    URL.revokeObjectURL = (uri) => {
      revoke.call(URL, uri)
      window.releasedSampleFiles++
    }
  })

  await page.goto('/files-input')
  const choose = page.getByRole('button', { name: 'Choose attachments', exact: true })
  const sample = page.getByRole('checkbox', { name: 'Use sample picker' })
  const pdfOnly = page.getByRole('checkbox', { name: 'PDFs only' })
  const field = choose.locator('..')

  await sample.check()
  await pdfOnly.check()
  await choose.click()
  await expect(field.getByRole('status')).toHaveText('Choose a PDF file.')
  await expect(field.getByText('sample.txt')).toHaveCount(0)
  expect(await page.evaluate(() => window.releasedSampleFiles)).toBe(1)

  await pdfOnly.uncheck()
  await choose.click()
  await expect(field.getByText('sample.txt')).toBeVisible()
  await field.getByRole('button', { name: 'Clear attachments' }).click()
  await expect.poll(() => page.evaluate(() => window.releasedSampleFiles)).toBe(2)
})
