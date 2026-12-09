import { expect, test } from '@playwright/test'

test('F2 enters a cell control and Escape resumes grid navigation', async ({
  page,
}) => {
  await page.goto('/data-grid-edit')
  const grid = page.getByRole('grid', { name: 'Editable people' })
  const firstCell = grid.getByRole('gridcell', { name: 'Edit Person 0001' })
  const secondCell = grid.getByRole('gridcell', { name: 'Edit Person 0002' })
  const edit = grid.getByRole('button', { name: 'Edit Person 0001' })

  await grid.press('Enter')
  await expect(firstCell).toBeFocused()
  await page.keyboard.press('F2')
  await expect(edit).toBeFocused()
  await page.keyboard.press('ArrowDown')
  await expect(edit).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(firstCell).toBeFocused()
  await page.keyboard.press('ArrowDown')
  await expect(secondCell).toBeFocused()
  await page.keyboard.press('ArrowUp')
  await expect(firstCell).toBeFocused()
  await page.keyboard.press('F2')
  await page.keyboard.press('Enter')

  const draft = grid.getByRole('textbox', { name: 'Draft name' })
  const editingCell = grid.getByRole('gridcell').filter({
    has: page.getByRole('textbox', { name: 'Draft name' }),
  })

  await draft.focus()
  await page.keyboard.press('ArrowLeft')
  await expect(draft).toBeFocused()

  await draft.evaluate((input) => {
    input.addEventListener('keydown', (event) => {
      if ('key' in event && event.key === 'Escape') event.preventDefault()
    }, { once: true })
  })

  await page.keyboard.press('Escape')
  await expect(draft).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(editingCell).toBeFocused()
})
