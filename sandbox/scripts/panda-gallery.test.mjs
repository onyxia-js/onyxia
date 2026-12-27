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
      assert.equal(await style('input', 'borderTopWidth'), '1px')
      await project.fill('Orion')
      assert.equal(await project.inputValue(), 'Orion')

      await visit('TextInput')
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
