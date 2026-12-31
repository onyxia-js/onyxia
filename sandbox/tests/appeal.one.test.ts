import { expect, open, test } from 'one/test'
import { runGallery } from 'onyxia/gallery'
import { explanation, suspended } from '../src/membership/outcomes.fixtures'
import { conflict, receipt } from '../src/membership/outcomes.gallery'
import { locate } from './gallery-locator'

for (const shots of [receipt, conflict]) {
  test('membership journey ' + shots[0].scenario, async () => {
    let app: Awaited<ReturnType<typeof open>>
    await runGallery(shots, {
      async open(entry) {
        app = await open(suspended(entry.scenario === 'membership.conflict'))
      },
      async wait(target) {
        const locator = locate(app, target)
        await app.clock.advance(100)
        await expect(locator).toHaveCount(1)
      },
      async waitForAbsence(target) {
        const locator = locate(app, target)
        await app.clock.settle()
        await expect(locator).toHaveCount(0)
      },
      async tap(target) {
        const locator = locate(app, target)
        await expect(locator).toHaveCount(1)
        await locator.tap()
      },
      async fill(target, input) {
        if (input !== 'explanation') throw Error('Unknown fixture input')
        const locator = locate(app, target)
        await expect(locator).toHaveCount(1)
        await locator.fill(explanation)
      },
      async checkpoint({ id }) {
        if (id === 'membership.suspended') await expect(app.getByText('Check account access')).toExist()
        if (id === 'membership.appeal-received') {
          await expect(app.getByText('Appeal received — pending review')).toExist()
          await expect(app.getByTestId('appeal-explanation')).toHaveCount(0)
        }
        if (id === 'membership.appeal-conflict') {
          await expect(app.getByText('Your appeal could not be confirmed.')).toExist()
          await expect(app.getByTestId('draft')).toHaveText(explanation)
        }
      },
    })
  })
}
