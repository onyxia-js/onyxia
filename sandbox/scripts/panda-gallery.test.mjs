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
      page.locator(selector).first().evaluate((el, key) => getComputedStyle(el)[key], key)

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

      await visit('Calendar')
      for (const selector of ['button', '[role=gridcell][aria-selected=false]']) {
        assert.equal(await style(selector, 'color'), foreground)
        assert.equal(await style(selector, 'backgroundColor'), 'rgba(0, 0, 0, 0)')
      }
      const selected = '[role=gridcell][aria-selected=true]'
      assert.equal(await style(selected, 'color'), foreground)
      assert.notEqual(await style(selected, 'backgroundColor'), 'rgba(0, 0, 0, 0)')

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
