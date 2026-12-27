import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { chromium } from '@playwright/test'

let browser
before(async () => {
  browser = await chromium.launch()
})
after(async () => browser?.close())

for (const theme of ['light', 'dark']) {
  test(`Panda controls follow the ${theme} gallery theme even with opposite browser defaults`, async () => {
    const page = await browser.newPage({
      viewport: { width: 402, height: 874 },
      colorScheme: theme === 'light' ? 'dark' : 'light',
    })
    async function visit(example) {
      await page.goto(`http://127.0.0.1:46782/?example=${example}&theme=${theme}`)
      await page.waitForSelector('main')
    }
    const style = (selector, key) =>
      page
        .locator(selector)
        .first()
        .evaluate((el, key) => getComputedStyle(el)[key], key)

    async function checkInput() {
      assert.equal(await style('input', 'height'), '40px')
      assert.equal(await style('input', 'fontSize'), '14px')
      assert.equal(await style('input', 'paddingLeft'), '12px')
      assert.equal(await style('input', 'borderTopWidth'), '1px')
    }

    const colorToken = (name) =>
      page.locator('main').evaluate((el, name) => {
        const sample = document.createElement('span')
        sample.style.color = 'var(--colors-' + name + ')'
        el.append(sample)
        const color = getComputedStyle(sample).color
        sample.remove()
        return color
      }, name)

    try {
      await visit('Field')
      assert.match(await style('section > div', 'fontFamily'), /sans-serif/)
      const project = page.getByRole('textbox', { name: 'Project' })
      assert.equal(await project.inputValue({ timeout: 3000 }), 'Atlas')
      await checkInput()
      const description = page.getByText('Visible to your team')
      const inputBox = await project.boundingBox()
      assert.equal((await description.boundingBox()).y - inputBox.y - inputBox.height, 6)
      const descriptionId = await description.getAttribute('id')
      assert.ok(descriptionId)
      assert.equal(await project.getAttribute('aria-describedby'), descriptionId)
      await project.fill('Orion')
      assert.equal(await project.inputValue(), 'Orion')

      await visit('TextInput')
      await checkInput()
      assert.equal(await style('main', 'colorScheme'), theme)
      assert.equal(await style('body', 'margin'), '0px')
      const foreground = await style('main', 'color')
      const label = await style('label', 'color')
      assert.equal(label, theme === 'dark' ? 'rgb(238, 241, 244)' : 'rgb(23, 33, 43)')

      for (const example of ['DateInput', 'TimeInput', 'DateTimeInput']) {
        await visit(example)
        assert.equal(await style('[role=group]', 'height'), '40px')
        assert.equal(await style('input', 'height'), '20px')
      }

      const selectedText = await colorToken('onyxia-on-primary')
      for (const example of ['CheckboxInput', 'CheckboxList']) {
        await visit(example)
        assert.equal(await style('input:checked + span svg', 'color'), selectedText)
      }
      await visit('Switch')
      assert.equal(await style('[data-checked] > span', 'backgroundColor'), selectedText)
      assert.notEqual(await style('[data-checked]', 'backgroundColor'), selectedText)

      for (const example of ['ColorSlider', 'ColorPicker', 'Slider']) {
        await visit(example)
        const thumb = page.getByRole('slider').first()
        const track = thumb.locator('..')
        const thumbBox = await thumb.boundingBox()
        const trackBox = await track.boundingBox()
        assert.equal(thumbBox.y + thumbBox.height / 2, trackBox.y + trackBox.height / 2)
        assert.equal(
          await track.evaluate((el) => getComputedStyle(el).backgroundColor),
          await colorToken('onyxia-control-track'),
        )
      }

      await visit('ComplexSelector')
      assert.equal(await style('button', 'width'), await style('section', 'width'))
      await visit('Typeahead')
      const input = await page.getByRole('combobox').boundingBox()
      const clear = await page.getByRole('button', { name: 'Clear Team' }).boundingBox()
      assert.equal(input.y + input.height / 2, clear.y + clear.height / 2)
      assert.ok(input.x + input.width < clear.x)

      for (const [example, selector] of [
        ['Tokenizer', 'li button'],
        ['PowerSearch', '[data-filter-action]'],
        ['DataGrid', '[data-grid-sort]'],
      ]) {
        await visit(example)
        assert.equal(await style(selector, 'appearance'), 'none')
        assert.equal(
          await style(selector, 'backgroundColor'),
          example === 'Tokenizer' ? 'rgba(0, 0, 0, 0)' : await colorToken('transparent'),
        )
      }

      await visit('CommandPalette')
      assert.equal(
        await style('[role=dialog]', 'backgroundColor'),
        await colorToken('onyxia-background'),
      )
      assert.equal(await style('[data-modal-backdrop]', 'position'), 'fixed')
      assert.equal(await style('[role=dialog] input', 'height'), '40px')
      await page.setViewportSize({ width: 402, height: 390 })
      const panel = await page.getByRole('dialog').boundingBox()
      assert.ok(panel.y >= 0 && panel.y + panel.height <= 390)
      await page.getByRole('combobox').fill('Research')
      assert.equal(await page.getByRole('option').innerText(), 'Research')

      await page.setViewportSize({ width: 402, height: 874 })
      await visit('Calendar')
      for (const selector of ['button', '[role=gridcell][aria-selected=false]']) {
        assert.equal(await style(selector, 'color'), foreground)
        assert.equal(await style(selector, 'backgroundColor'), 'rgba(0, 0, 0, 0)')
      }
      const selected = '[role=gridcell][aria-selected=true]'
      assert.equal(await style(selected, 'color'), foreground)
      assert.notEqual(await style(selected, 'backgroundColor'), 'rgba(0, 0, 0, 0)')

      await visit('RichTextEditor')
      const editor = page.locator('.onyxia-richtext-content')
      assert.equal(await style('.onyxia-richtext-content', 'paddingLeft'), '12px')
      assert.equal(await style('.onyxia-richtext-content > p', 'marginTop'), '0px')
      await editor.click()
      await page.keyboard.press('End')
      await page.keyboard.type(' Saved.')
      assert.equal(await editor.innerText(), 'Review Atlas today. Saved.')
      assert.equal(await editor.locator('strong').innerText(), 'Atlas')

      await visit('CheckboxInput')
      const push = page.getByRole('checkbox', { name: 'Push' })
      await push.check()
      assert.ok(await push.isChecked())
      assert.ok(await page.getByRole('checkbox', { name: 'SMS' }).isDisabled())

      await visit('SelectSizes')
      const sizes = page.getByRole('combobox')
      assert.equal(await sizes.count(), 4)
      for (const control of await sizes.all()) {
        const bounds = await control.boundingBox()
        const icon = await control.locator('svg').boundingBox()
        assert.equal(bounds.width, 200)
        assert.ok(bounds.x + bounds.width - icon.x - icon.width >= 8)
        assert.ok(icon.y > bounds.y && icon.y + icon.height < bounds.y + bounds.height)
      }
      assert.ok(await sizes.nth(1).isDisabled())
      assert.equal(await sizes.nth(2).getAttribute('aria-invalid'), 'true')

      await visit('Select')
      const trigger = page.getByRole('combobox')
      await trigger.click()
      await page.mouse.move(0, 0)
      const available = '[role=option][aria-selected=false]:enabled'
      assert.equal(await style(available, 'backgroundColor'), await colorToken('transparent'))
      assert.equal(await style(available, 'color'), foreground)
      assert.equal(await style('[role=option]:disabled', 'cursor'), 'not-allowed')
      assert.equal(await style('[role=option]:disabled', 'opacity'), '0.4')
      await trigger.press('ArrowDown')
      assert.equal(await page.locator('[role=option][data-active]').innerText(), 'Research')
      assert.equal(await style(available, 'backgroundColor'), await colorToken('onyxia-accent'))
      await trigger.press('Enter')
      assert.equal(await trigger.innerText(), 'Research')
    } finally {
      await page.close()
    }
  })
}
