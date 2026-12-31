import type { TestApp } from 'one/test'
import type { GalleryTarget } from 'onyxia/gallery'

type LocatorApp = Pick<TestApp, 'getByTestId' | 'getByRole' | 'getByText'>

export function locate(app: LocatorApp, target: GalleryTarget | { textbox: string }) {
  if ('within' in target || 'region' in target) {
    throw Error('One cannot search within a Gallery scope. Use a unique testId.')
  }
  if ('testId' in target) return app.getByTestId(target.testId)
  if ('button' in target) return app.getByRole('button', { name: target.button })
  if ('textbox' in target) return app.getByRole('textbox', { name: target.textbox })
  return app.getByText(target.text)
}

export async function waitForAbsence(
  app: LocatorApp & Pick<TestApp, 'clock'>,
  target: GalleryTarget,
) {
  const locator = locate(app, target)
  const interval = 100
  const timeout = 2000

  for (let elapsed = 0; (await locator.count()) !== 0; elapsed += interval) {
    if (elapsed >= timeout) throw Error(`Gallery target still present after ${timeout} ms`)
    await app.clock.advance(interval)
  }
}
