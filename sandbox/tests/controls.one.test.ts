import { expect, open, test } from 'one/test'

test('controls update from switch, native editor and select interactions', async () => {
  const app = await open({ path: '/controls', height: 1900 })
  await app.getByTestId('notifications').tap()
  await expect(app.getByTestId('notification-state')).toHaveText('Notifications off')
  await app.getByTestId('display-name').fill('Ada')
  await expect(app.getByTestId('name-value')).toHaveText('Ada')
  await app.getByRole('button', { name: 'Clear text' }).tap()
  await expect(app.getByTestId('name-value')).toHaveText('Name empty')
  await app.getByTestId('notes').fill('A draft')
  await expect(app.getByTestId('notes-length')).toHaveText('7 characters')
  await app.getByRole('combobox', { name: 'Move to Select an option' }).tap()
  await app.getByRole('option', { name: 'Later' }).tap()
  await expect(app.getByTestId('folder-value')).toHaveText('later')
}, { targets: ['headless', 'web'] })

test('controls filter multiple selections and switch panels', async () => {
  const app = await open({ path: '/controls', height: 1900 })
  await app.getByRole('button', { name: 'Tags Select an option' }).tap()
  await app.getByRole('combobox', { name: 'Tags: Filter options' }).fill('Lat')
  await expect(app.getByRole('option', { name: 'Inbox New messages' })).toHaveCount(0)
  await app.getByRole('option', { name: 'Select all' }).tap()
  await expect(app.getByTestId('tag-value')).toHaveText('later')
  await app.getByRole('combobox', { name: 'Tags: Filter options' }).fill('')
  await app.getByRole('option', { name: 'Select all' }).tap()
  await expect(app.getByTestId('tag-value')).toHaveText('later, inbox')
  await app.getByRole('option', { name: 'Later' }).tap()
  await expect(app.getByTestId('tag-value')).toHaveText('inbox')
  const done = app.getByRole('button', { name: 'Done' })
  if (await done.count()) await done.tap()
  await app.getByRole('tab', { name: 'History' }).tap()
  await expect(app.getByRole('tabpanel', { name: 'History' })).toHaveText('History panel')
}, { targets: ['headless', 'web'] })

test('controls retain focusable editor and switch semantics on native hosts', async () => {
  const app = await open('/controls')
  await app.getByTestId('notifications').tap()
  await expect(app.getByTestId('notification-state')).toHaveText('Notifications off')
  await app.getByTestId('display-name').fill('Ada')
  await expect(app.getByTestId('name-value')).toHaveText('Ada')
})

test('controls preserve dialog dismissal and menu actions', async () => {
  const app = await open('/controls-presentations')
  await app.getByRole('button', { name: 'Open preferences' }).tap()
  await expect(app.getByRole('textbox', { name: 'Project name' })).toExist()
  await app.getByRole('button', { name: 'Close' }).tap()
  await app.getByRole('button', { name: 'Actions' }).tap()
  await app.getByRole('menuitem', { name: 'Rename' }).tap()
  await expect(app.getByTestId('last-action')).toHaveText('Renamed')
  await app.getByRole('button', { name: 'Open inspector' }).tap()
  await expect(app.getByText('Inspect the active selection.')).toExist()
  await app.getByRole('button', { name: 'Close' }).tap()
  await app.getByRole('button', { name: 'Delete draft' }).tap()
  await app.getByRole('button', { name: 'Delete' }).tap()
  await expect(app.getByTestId('last-action')).toHaveText('Deleted')
  await app.getByRole('button', { name: 'More details' }).tap()
  await expect(app.getByText('Delivery details')).toExist()
})

test('controls choose suggestions', async () => {
  const app = await open('/controls-suggestions')
  await app.getByRole('combobox', { name: 'Find mailbox' }).fill('Lat')
  await app.getByRole('option', { name: 'Later' }).tap()
  await expect(app.getByTestId('suggestion-value')).toHaveText('later')
  await app.getByRole('button', { name: 'Clear Find mailbox' }).tap()
  await expect(app.getByTestId('suggestion-value')).toHaveText('')
  const pinned = app.getByRole('combobox', { name: 'Pinned mailboxes' })
  await pinned.fill('In')
  await app.getByRole('option', { name: 'Inbox' }).tap()
  await pinned.fill('In')
  await expect(app.getByRole('option', { name: 'Inbox' })).toHaveCount(0)
  await app.getByRole('button', { name: 'Remove Inbox' }).tap()
  await expect(app.getByRole('button', { name: 'Remove Inbox' })).toHaveCount(0)
}, { targets: ['headless', 'web'] })

test('controls choose a calendar range', async () => {
  const app = await open({ path: '/controls-search', height: 1900 })
  await app.getByRole('gridcell', { name: 'Tuesday, November 17, 2026' }).tap()
  await app.getByRole('gridcell', { name: 'Thursday, November 19, 2026' }).tap()
  await expect(app.getByTestId('calendar-value')).toHaveText('2026-11-17 to 2026-11-19')
}, { targets: ['headless', 'web'] })

test('date range input commits presets and calendar selections and clears', async () => {
  const app = await open({ path: '/controls-search', height: 1900 })
  await app.getByRole('button', { name: 'Stay dates Choose dates' }).tap()
  await expect(app.getByRole('button', { name: 'Outside December' })).toExist()
  await expect(app.getByTestId('stay-value')).toHaveText('')
  await app.getByRole('button', { name: 'Holiday weekend' }).tap()
  await expect(app.getByTestId('stay-value')).toHaveText('2026-12-24 to 2026-12-27')
  await app.getByRole('button', { name: 'Clear Stay dates' }).tap()
  await expect(app.getByTestId('stay-value')).toHaveText('empty')
  await app.getByRole('button', { name: 'Stay dates Choose dates' }).tap()
  await app.getByRole('gridcell', { name: 'Tuesday, December 15, 2026' }).tap()
  await app.getByRole('gridcell', { name: 'Thursday, December 17, 2026' }).tap()
  await expect(app.getByTestId('stay-value')).toHaveText('2026-12-15 to 2026-12-17')
}, { targets: ['headless', 'web'] })

test('pin input fills the code and reports completion', async () => {
  const app = await open({ path: '/controls-search', height: 1900 })
  await app.getByRole('textbox', { name: 'Verification code' }).fill('1234')
  await expect(app.getByTestId('completed-code')).toHaveText('1234')
}, { targets: ['headless', 'web'] })

test('rating selects a half star and clears when pressed again', async () => {
  const app = await open({ path: '/controls-search', height: 1900 })
  await app.getByRole('radio', { name: '2.5 stars' }).tap()
  await expect(app.getByTestId('rating-value')).toHaveText('2.5')
  await app.getByRole('radio', { name: '2.5 stars' }).tap()
  await expect(app.getByTestId('rating-value')).toHaveText('Unrated')
}, { targets: ['headless', 'web'] })

test('color picker updates the value from a preset', async () => {
  const app = await open({ path: '/controls-search', height: 1900 })
  await app.getByRole('option', { name: 'Ocean blue' }).tap()
  await expect(app.getByTestId('color-value')).toHaveText('#0088cc')
}, { targets: ['headless', 'web'] })

test('meter exposes a named measurement', async () => {
  const app = await open({ path: '/controls-search', height: 1900 })
  await expect(app.getByRole('meter', { name: 'Storage used' })).toExist()
}, { targets: ['headless', 'web'] })

test('checkbox row toggles the associated setting', async () => {
  const app = await open({ path: '/controls-search', height: 1900 })
  await app.getByRole('checkbox', { name: 'Product updates' }).tap()
  await expect(app.getByTestId('checkbox-value')).toHaveText('Subscribed')
}, { targets: ['headless', 'web'] })

test('checkbox list updates choices and shows unavailable options', async () => {
  const app = await open('/controls-choices')
  await app.getByRole('checkbox', { name: 'Push notifications' }).tap()
  await expect(app.getByTestId('enabled-channels')).toHaveText('email, push')
  await expect(app.getByRole('checkbox', { name: 'SMS' })).toExist()
  await expect(app.getByTestId('enabled-channels')).toHaveText('email, push')
  await app.getByRole('checkbox', { name: 'Email' }).tap()
  await expect(app.getByTestId('enabled-channels')).toHaveText('push')
}, { targets: ['headless', 'web'] })

test('radio list switches the selected option', async () => {
  const app = await open('/controls-choices')
  await app.getByRole('radio', { name: 'Email' }).tap()
  await expect(app.getByTestId('primary-channel')).toHaveText('email')
  await app.getByRole('radio', { name: 'Push notifications' }).tap()
  await expect(app.getByTestId('primary-channel')).toHaveText('push')
}, { targets: ['headless', 'web'] })

test('themed field updates validation feedback', async () => {
  const app = await open('/controls-choices')
  await expect(app.getByTestId('field-error')).toHaveText('Accept to continue')
  await app.getByTestId('field-input').tap()
  await expect(app.getByTestId('field-error')).toHaveCount(0)
}, { targets: ['headless', 'web'] })

test('collapsible opens and closes a detail panel', async () => {
  const app = await open('/controls-choices')
  const details = app.getByTestId('delivery-details')
  const trigger = app.getByRole('button', { name: 'Delivery details' })
  await expect(details).toHaveCount(0)
  await trigger.tap()
  await expect(details).toHaveText('We send updates on Fridays.')
  await trigger.tap()
  await expect(details).toHaveCount(0)
}, { targets: ['headless', 'web'] })

test('accordion replaces the open section in single-open mode', async () => {
  const app = await open('/controls-choices')
  await app.getByRole('button', { name: 'Schedule' }).tap()
  await expect(app.getByTestId('faq-schedule')).toHaveText('Updates arrive on Fridays.')
  await app.getByRole('button', { name: 'Supported channels' }).tap()
  await expect(app.getByTestId('faq-channels')).toHaveText('Email and push.')
  await expect(app.getByTestId('faq-schedule')).toHaveCount(0)
}, { targets: ['headless', 'web'] })

test('custom selector retains its selection after a rejected save', async () => {
  const app = await open({ path: '/controls-choices', height: 1900 })
  await app.getByRole('button', { name: 'Shipping speed Standard' }).tap()
  await app.getByRole('button', { name: 'Try overnight' }).tap()
  await expect(app.getByTestId('shipping-error')).toHaveText('Overnight shipping unavailable')
  await expect(app.getByRole('button', { name: 'Shipping speed Standard' })).toExist()
  await app.getByRole('button', { name: 'Choose express' }).tap()
  await expect(app.getByRole('button', { name: 'Shipping speed Express' })).toExist()
}, { targets: ['headless', 'web'] })
