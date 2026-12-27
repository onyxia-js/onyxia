import { expect, open, test } from 'one/test'
import { runGallery, type GalleryTarget } from 'onyxia/gallery'
import { explanation, suspended } from '../src/membership/outcomes.fixtures'
import { conflict, receipt } from '../src/membership/outcomes.gallery'

for (const shots of [receipt, conflict]) {
  test('membership journey ' + shots[0].scenario, async () => {
    let app: Awaited<ReturnType<typeof open>>
    function locate(target: GalleryTarget | { textbox: string }) {
      if (!('testId' in target)) throw Error('Expected a test ID')
      return app.getByTestId(target.testId)
    }
    await runGallery(shots, {
      async open(entry) {
        app = await open(suspended(entry.scenario === 'membership.conflict'))
      },
      async wait(target) {
        await app.clock.advance(100)
        await expect(locate(target)).toExist()
      },
      async tap(target) { await locate(target).tap() },
      async fill(target, input) {
        if (input !== 'explanation') throw Error('Unknown fixture input')
        await locate(target).fill(explanation)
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
