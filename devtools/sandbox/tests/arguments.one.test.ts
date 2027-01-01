import { expect, open, test } from 'one/test'

async function openProfileAction(title = 'Create profiles', path = '/devtools-live', height = 820) {
  const app = await open({ path, width: 420, height })
  const button = (name: string) => app.getByRole('button', { name })
  const field = (name: string) => app.getByRole('textbox', { name })

  await button('Show argument example').tap()
  await app.getByRole('tab', { name: 'Actions' }).tap()
  await button('Configure ' + title).tap()
  return { app, button, field, run: button('Run ' + title) }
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

    await expect(app.getByText('1–10')).toExist()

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
    await expect(app.getByRole('status', { name: 'Running Create profiles…' })).toExist()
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

test(
  'open-ended fields build named properties and mixed lists without editing JSON',
  async () => {
    const { app, button, field, run } = await openProfileAction(
      'Set metadata',
      '/devtools-live?inputs',
    )

    const choose = async (name: string, item: string) => {
      await app.getByRole('combobox', { name }).tap()
      await app.getByRole('option', { name: item }).tap()
    }

    await run.tap()
    await expect(app.getByText('Choose a value.')).toExist()
    await button('Home').tap()
    await expect(app.getByTestId('focus')).toHaveText('Audience')
    await choose('Audience', 'Team')

    const name = field('Properties property name')

    await name.fill('values')
    await run.tap()
    await expect(app.getByText('Add the property or clear its name before running.')).toExist()
    await expect(button('Details')).toHaveCount(0)
    await button('Home').tap()
    await expect(app.getByTestId('focus')).toHaveText('Properties property name')
    await choose('Properties type', 'List')
    await name.tap()
    await button('Enter').tap()
    await expect(app.getByRole('combobox', { name: 'Properties.values type' })).toExist()
    await button('Home').tap()
    await expect(app.getByTestId('focus')).toHaveText('Add Properties.values')
    await name.fill('values')
    await expect(app.getByText('This name is already in use.')).toExist()
    await name.tap()
    await button('Enter').tap()
    await expect(app.getByText('This name is already in use.')).toExist()
    await run.tap()
    await expect(app.getByRole('alert')).toHaveText('This name is already in use.')
    await expect(app.getByText('Add the property or clear its name before running.')).toHaveCount(0)
    await button('Read focus').tap()
    await expect(app.getByTestId('focus')).toHaveText('Properties property name')
    await name.fill('')
    await choose('Properties.values type', 'Number')
    await button('Add Properties.values').tap()
    await button('Home').tap()
    await expect(app.getByTestId('focus')).toHaveText('Properties.values 1')
    await field('Properties.values 1').fill('4.25')
    await choose('Properties.values type', 'Text')
    await button('Add Properties.values').tap()
    await field('Properties.values 2').fill('4.25')
    await expect(app.getByText('Number')).toExist()
    await expect(app.getByText('Text')).toHaveCount(2)
    await run.tap()
    await button('Details').tap()
    await expect(
      app.getByText(
        JSON.stringify({ Properties: { values: [4.25, '4.25'] }, Audience: 'Team' }, null, 2),
      ),
    ).toExist()
  },
  { targets: ['web'] },
)

test(
  'a dotted property and a nested field have distinct names and validation targets',
  async () => {
    const { app, button, field, run } = await openProfileAction(
      'Set metadata',
      '/devtools-live?inputs',
    )

    const add = async (path: string, key: string) => {
      await field(path + ' property name').fill(key)
      await button('Add ' + path).tap()
    }

    await add('Properties', 'delivery.code')
    await app.getByRole('combobox', { name: 'Properties type' }).tap()
    await app.getByRole('option', { name: 'Group' }).tap()
    await add('Properties', 'delivery')
    await add('Properties.delivery', 'code')
    await run.tap()
    await expect(app.getByRole('alert')).toHaveText('Enter text.')
    await button('Read focus').tap()
    await expect(app.getByTestId('focus')).toHaveText('Properties["delivery.code"]')
    await field('Properties["delivery.code"]').fill('flat')
    await run.tap()
    await button('Read focus').tap()
    await expect(app.getByTestId('focus')).toHaveText('Properties.delivery.code')
    await field('Properties.delivery.code').fill('nested')
    await app.getByRole('combobox', { name: 'Audience' }).tap()
    await app.getByRole('option', { name: 'Team' }).tap()
    await run.tap()
    await button('Details').tap()

    const Properties = { 'delivery.code': 'flat', delivery: { code: 'nested' } }

    await expect(app.getByText(JSON.stringify({ Properties, Audience: 'Team' }, null, 2))).toExist()
  },
  { targets: ['web'] },
)

test(
  'short action panels reveal validation and the latest outcome after a run',
  async () => {
    const app = await open({ path: '/devtools-live?inputs', width: 380, height: 555 })
    const button = (name: string) => app.getByRole('button', { name })

    await button('Show argument example').tap()
    await app.getByRole('tab', { name: 'Actions' }).tap()
    await button('Configure Create profiles').tap()
    await button('Run Create profiles').tap()
    await expect(app.getByText('Enter text.')).toExist()
    await button('Home').tap()
    await expect(app.getByTestId('focus')).toHaveText('Profile.name')
    await app.getByRole('textbox', { name: 'Profile.name' }).fill('Finley')
    await button('Run Create profiles').tap()
    await app.clock.settle()
    await button('Check status').tap()
    await app.clock.advance(100)
    await expect(app.getByTestId('panel-metrics')).toHaveText('Status visible')
    await button('Details').tap()
    await expect(button('Hide details')).toExist()
  },
  { targets: ['web'] },
)

test(
  'long choices with a shared prefix show the full selection and send the right value',
  async () => {
    const { app, run, button } = await openProfileAction(
      'Set metadata',
      '/devtools-live?inputs=menu',
      464,
    )

    const audience = app.getByRole('combobox', { name: 'Audience' })
    const name = 'Everyone with access to the shared workspace including external collaborators'

    await audience.tap()
    await app.clock.settle()
    await app.clock.advance(100)
    await expect(app.getByTestId('panel-metrics')).toHaveText('Menu visible')
    await app.getByRole('option', { name }).tap()
    await button('Measure panel').tap()

    const metrics = await app.getByTestId('panel-metrics').text()

    expect(metrics.includes('button')).toBe(true)
    expect(metrics.includes('clipped')).toBe(false)
    await run.tap()
    await button('Details').tap()
    await expect(
      app.getByText(JSON.stringify({ Properties: {}, Audience: name }, null, 2)),
    ).toExist()
  },
  { targets: ['web'] },
)

test(
  'live actions explain a temporary block without losing the draft',
  async () => {
    const { app, button, field, run } = await openProfileAction(
      'Create profiles',
      '/devtools-live?inputs',
      532,
    )

    const reason = app.getByText('Directory is offline.')

    await field('Profile.name').fill('Taylor')
    await button('Pause profiles').tap()
    await expect(reason).toExist()
    await app.clock.settle()
    await button('Check status').tap()
    await app.clock.advance(100)
    await expect(app.getByTestId('panel-metrics')).toHaveText('Status visible')
    await button('Back to actions').tap()
    await button('Read focus').tap()
    await expect(app.getByTestId('focus')).toHaveText('Filter actions')
    await button('Resume profiles').tap()
    await button('Configure Create profiles, Draft').tap()
    await expect(reason).toHaveCount(0)
    await run.tap()
    await expect(button('Details')).toExist()
  },
  { targets: ['web'] },
)

test(
  'unfinished property and list types follow the action draft and reset on discard',
  async () => {
    const { app, button, field, run } = await openProfileAction(
      'Set metadata',
      '/devtools-live?inputs',
    )

    const choose = async (name: string, item: string) => {
      await app.getByRole('combobox', { name }).tap()
      await app.getByRole('option', { name: item }).tap()
    }

    const resume = async () => {
      await button('Back to actions').tap()
      await button('Configure Set metadata, Draft').tap()
    }

    await field('Properties property name').fill('amounts')
    await choose('Properties type', 'List')
    await resume()
    await button('Add Properties').tap()
    await expect(app.getByRole('combobox', { name: 'Properties.amounts type' })).toExist()
    await choose('Properties.amounts type', 'Number')
    await resume()
    await button('Add Properties.amounts').tap()
    await field('Properties.amounts 1').fill('12')
    await choose('Audience', 'Team')
    await run.tap()
    await button('Details').tap()
    await expect(
      app.getByText(JSON.stringify({ Properties: { amounts: [12] }, Audience: 'Team' }, null, 2)),
    ).toExist()

    await choose('Properties type', 'Switch')
    await field('Properties property name').fill('active')
    await button('Add Properties').tap()
    await button('Home').tap()
    await expect(app.getByTestId('focus')).toHaveText('Properties.active')
    await button('Discard draft').tap()
    await button('Read focus').tap()
    await expect(app.getByTestId('focus')).toHaveText('Properties property name')
    await field('Properties property name').fill('label')
    await button('Add Properties').tap()
    await expect(field('Properties.label')).toExist()
    await button('Home').tap()
    await expect(app.getByTestId('focus')).toHaveText('Properties.label')
    await button('Remove Properties.label').tap()
    await button('Read focus').tap()
    await expect(app.getByTestId('focus')).toHaveText('Properties property name')
  },
  { targets: ['web'] },
)

test(
  'new object list items focus the first nested field even when Add disappears',
  async () => {
    const { app, button, field, run } = await openProfileAction(
      'Invite profiles',
      '/devtools-live?inputs',
    )

    const add = button('Add People')

    for (const [index, name] of ['River', 'Taylor'].entries()) {
      const path = 'People ' + (index + 1) + '.profile.name'

      await add.tap()
      await button('Read focus').tap()
      await expect(app.getByTestId('focus')).toHaveText(path)
      await field(path).fill(name)
    }

    await expect(add).toHaveCount(0)
    await button('Remove People 1').tap()
    await button('Read focus').tap()
    await expect(app.getByTestId('focus')).toHaveText('Add People')
    await run.tap()
    await button('Details').tap()
    await expect(
      app.getByText(JSON.stringify({ People: [{ profile: { name: 'Taylor' } }] }, null, 2)),
    ).toExist()
  },
  { targets: ['web'] },
)

test(
  'bounded lists focus Add, explain missing items and enforce the limit after removal',
  async () => {
    const { app, button, field, run } = await openProfileAction(
      'Compare profiles',
      '/devtools-live?inputs',
    )

    const add = button('Add Names')

    await expect(app.getByText('Exactly 2 items')).toExist()
    await run.tap()
    await expect(app.getByText('Add 2 items.')).toExist()
    await button('Home').tap()
    await expect(app.getByTestId('focus')).toHaveText('Add Names')
    await add.tap()
    await field('Names 1').fill('River')
    await run.tap()
    await expect(app.getByText('Add 1 more item.')).toExist()
    await expect(button('Details')).toHaveCount(0)
    await add.tap()
    await expect(add).toHaveCount(0)
    await button('Home').tap()
    await expect(app.getByTestId('focus')).toHaveText('Names 2')
    await field('Names 2').fill('Taylor')
    await button('Back to actions').tap()
    await button('Configure Compare profiles, Draft').tap()
    await button('Read focus').tap()
    await expect(app.getByTestId('focus')).toHaveText('Names 1')
    await button('Remove Names 1').tap()
    await button('Read focus').tap()
    await expect(app.getByTestId('focus')).toHaveText('Add Names')
    await add.tap()
    await field('Names 2').fill('Finley')
    await run.tap()
    await button('Details').tap()
    await expect(app.getByText(JSON.stringify({ Names: ['Taylor', 'Finley'] }, null, 2))).toExist()
  },
  { targets: ['web'] },
)

test(
  'empty text from nested defaults runs unchanged while a new item needs a value',
  async () => {
    const { app, button, field, run } = await openProfileAction(
      'Format names',
      '/devtools-live?inputs',
    )

    await button('Read focus').tap()
    await expect(app.getByTestId('focus')).toHaveText('Format.prefix')

    async function checkResult(suffixes: string[]) {
      const Format = { prefix: '', size: 0, style: 'Short', suffixes }

      await run.tap()
      await button('Details').tap()
      await expect(app.getByText(JSON.stringify({ Format }, null, 2))).toExist()
    }

    await expect(app.getByText('Required')).toHaveCount(0)
    await checkResult([''])
    await button('Add Format.suffixes').tap()
    await run.tap()
    await expect(app.getByText('Enter text.')).toExist()
    await field('Format.suffixes 2').fill('Jr.')
    await checkResult(['', 'Jr.'])
  },
  { targets: ['web'] },
)

test(
  'long command names fit the narrow action list, editor, running footer and result',
  async () => {
    const app = await open({ path: '/devtools-live?inputs=layout', width: 380, height: 642 })
    const title = 'RebuildDevelopmentWorkspaceSearchIndexForAllConnectedProjects'
    const tap = (name: string) => app.getByRole('button', { name }).tap()
    const sizes: string[] = []
    async function measure() {
      await app.clock.settle()
      await tap('Measure panel')
      sizes.push(await app.getByTestId('panel-metrics').text())
    }

    await tap('Show argument example')
    await app.getByRole('tab', { name: 'Actions' }).tap()
    await measure()
    await tap('Configure ' + title)
    await measure()
    await tap('Hold next update')
    await tap('Run ' + title)
    await expect(app.getByRole('status', { name: 'Running ' + title + '…' })).toExist()
    await measure()
    await tap('Accept update')
    await tap('Back to actions')
    await expect(app.getByText(title + ' · Succeeded')).toExist()
    await measure()
    expect(sizes.join(' / ')).toBe('Fits / Fits / Fits / Fits')
  },
  { targets: ['web'] },
)

test(
  'failed live actions copy just the error and reset feedback on dismissal',
  async () => {
    const app = await open({ path: '/devtools-live?inputs=clipboard', width: 380, height: 680 })
    const button = (name: string) => app.getByRole('button', { name })
    const copy = button('Copy result')

    await app.getByRole('tab', { name: 'Actions' }).tap()
    await button('Run Refresh').tap()
    await copy.tap()
    await expect(app.getByRole('alert')).toHaveText('Could not copy result')
    await copy.tap()
    await expect(button('Result copied')).toExist()
    await expect(app.getByTestId('panel-metrics')).toHaveText('Network offline')
    await button('Dismiss').tap()
    await button('Results').tap()
    await app.getByRole('menuitem', { name: 'Refresh' }).tap()
    await expect(copy).toExist()
    await expect(button('Result copied')).toHaveCount(0)
  },
  { targets: ['web'] },
)

test(
  'action details copy nested results and allow retry after clipboard denial',
  async () => {
    const { app, button, field, run } = await openProfileAction(
      'Create profiles',
      '/devtools-live?inputs=clipboard',
    )

    const copy = button('Copy result')

    await field('Profile.name').fill('Taylor')
    await run.tap()
    await expect(copy).toHaveCount(0)
    await button('Details').tap()
    await copy.tap()
    await expect(app.getByRole('alert')).toHaveText('Could not copy result')
    await copy.tap()
    await expect(button('Result copied')).toExist()
    await expect(app.getByText('Could not copy result')).toHaveCount(0)
    expect(JSON.parse(await app.getByTestId('panel-metrics').text())).toEqual({
      Count: 2,
      Profile: { name: 'Taylor' },
      Active: false,
      Choice: 'Member',
      Tags: [],
    })

    await button('Hide details').tap()
    await expect(button('Result copied')).toHaveCount(0)
  },
  { targets: ['web'] },
)

test(
  'multiline action text keeps line breaks through draft recovery and submission',
  async () => {
    const { app, button, field, run } = await openProfileAction(
      'Set metadata',
      '/devtools-live?inputs',
    )

    const note = 'First paragraph.\n\nSecond paragraph.'

    await field('Properties property name').fill('note')
    await button('Add Properties').tap()

    const checkHeight = async (height: number) => {
      await button('Measure panel').tap()

      const metrics = await app.getByTestId('panel-metrics').text()

      expect(metrics.includes('textarea ' + height + '/12px')).toBe(true)
    }

    await checkHeight(24)
    await field('Properties.note').fill(note)
    await checkHeight(54)
    await button('Back to actions').tap()
    await button('Configure Set metadata, Draft').tap()
    await app.getByRole('combobox', { name: 'Audience' }).tap()
    await app.getByRole('option', { name: 'Team' }).tap()
    await run.tap()
    await button('Details').tap()
    await expect(
      app.getByText(JSON.stringify({ Properties: { note }, Audience: 'Team' }, null, 2)),
    ).toExist()
  },
  { targets: ['web'] },
)
