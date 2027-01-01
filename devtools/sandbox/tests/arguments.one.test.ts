import { expect, open, test } from 'one/test'

async function openProfileAction() {
  const app = await open({ path: '/devtools-live', width: 420, height: 820 })
  const button = (name: string) => app.getByRole('button', { name })
  const field = (name: string) => app.getByRole('textbox', { name })

  await button('Show argument example').tap()
  await app.getByRole('tab', { name: 'Actions' }).tap()
  await button('Configure Create profiles, Configure').tap()
  return { app, button, field, run: button('Run Create profiles') }
}

test(
  'action arguments preserve typed defaults and nest the profile name',
  async () => {
    const { app, button, field, run } = await openProfileAction()

    await field('Profile.name').fill('Taylor')
    await run.tap()
    await button('Details').tap()

    const payload = {
      Count: 2,
      Profile: { name: 'Taylor' },
      Active: false,
      Choice: 'Member',
      Tags: [],
    }

    await expect(app.getByText(JSON.stringify(payload, null, 2))).toExist()
  },
  { targets: ['web'] },
)

test(
  'action arguments validate counts and submit the selected role, switch and remaining tags',
  async () => {
    const { app, button, field, run } = await openProfileAction()
    const count = field('Count')

    await field('Profile.name').fill('River')
    await count.fill('2.5')
    await run.tap()
    await expect(app.getByText('Enter a whole number.')).toExist()
    await expect(button('Details')).toHaveCount(0)
    await count.fill('0')
    await run.tap()
    await expect(app.getByText('Use 1 or more.')).toExist()
    await expect(button('Details')).toHaveCount(0)
    await count.fill('4')
    await app.getByRole('switch', { name: 'Active' }).tap()
    await app.getByRole('combobox', { name: 'Choice' }).tap()
    await app.getByRole('option', { name: 'Admin' }).tap()
    await button('Add Tags').tap()
    await field('Tags 1').fill('Draft')
    await button('Add Tags').tap()
    await field('Tags 2').fill('Engineering')
    await button('Remove Tags 1').tap()
    await expect(field('Tags 2')).toHaveCount(0)
    await button('Hold next update').tap()
    await run.tap()
    await expect(app.getByText('Running Create profiles…')).toExist()
    await button('Accept update').tap()
    await button('Details').tap()

    const payload = {
      Count: 4,
      Profile: { name: 'River' },
      Active: true,
      Choice: 'Admin',
      Tags: ['Engineering'],
    }

    await expect(app.getByText(JSON.stringify(payload, null, 2))).toExist()
  },
  { targets: ['web'] },
)
