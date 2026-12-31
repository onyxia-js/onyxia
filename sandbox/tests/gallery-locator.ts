import type { TestApp } from 'one/test'
import type { GalleryTarget } from 'onyxia/gallery'

export function locate(
  app: Pick<TestApp, 'getByTestId' | 'getByRole' | 'getByText'>,
  target: GalleryTarget | { textbox: string },
) {
  if ('within' in target || 'region' in target) {
    throw Error('One cannot search within a Gallery scope. Use a unique testId.')
  }
  if ('testId' in target) return app.getByTestId(target.testId)
  if ('button' in target) return app.getByRole('button', { name: target.button })
  if ('textbox' in target) return app.getByRole('textbox', { name: target.textbox })
  return app.getByText(target.text)
}
