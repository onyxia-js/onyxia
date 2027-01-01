import { expect, open, test } from 'one/test'

const path = '/devtools-preview'

test(
  'viewer preview filters collapsed tweak groups and reverts all drafts including hidden ones',
  async () => {
    const app = await open({ path, width: 380, height: 420, appearance: 'dark' })
    const filter = app.getByRole('textbox', { name: 'Filter tweaks' })
    const spacing = app.getByRole('textbox', { name: 'Card spacing' })
    const appearance = app.getByRole('button', { name: 'Appearance' })
    const status = app.getByTestId('editor-status')

    await appearance.tap()
    await expect(spacing).toHaveCount(0)
    await filter.fill('  APPEARANCE  ')
    await spacing.fill('20')
    await app.getByRole('textbox', { name: 'Corner radius' }).fill('16')

    const accent = (hex: string) => app.getByRole('button', { name: 'Edit Accent color, ' + hex })

    await accent('#3b82f6').tap()
    await app.getByRole('textbox', { name: 'Color value' }).fill('#11223380')
    await app.getByRole('button', { name: 'Close color picker' }).tap()
    await expect(accent('#11223380')).toExist()
    await expect(status).toHaveText('3 unsaved changes')
    await filter.fill('radius appearance')
    await expect(spacing).toHaveCount(0)
    await app.getByRole('button', { name: 'Revert Corner radius' }).tap()
    await expect(status).toHaveText('2 unsaved changes')
    await filter.fill('nothing here')
    await expect(app.getByText('No tweaks match your filter.')).toExist()
    await app.getByRole('button', { name: 'Revert' }).tap()
    await expect(status).toHaveCount(0)
    await app.getByRole('button', { name: 'Clear filter' }).tap()
    await expect(spacing).toHaveCount(0)
    await appearance.tap()
    await expect(accent('#3b82f6')).toExist()
    await spacing.fill('12')
    await expect(status).toHaveCount(0)
    await app.getByRole('switch', { name: 'Show layout guides' }).tap()
    await app.getByRole('button', { name: 'Save in preview' }).tap()
    await expect(status).toHaveText('Saved in this preview')
  },
  { targets: ['web'] },
)

test(
  'the sample color picker restores the saved accent after a later edit',
  async () => {
    const app = await open({ path, width: 328, height: 420 })
    const button = (name: string) => app.getByRole('button', { name })
    const change = async (previous: string, next: string) => {
      await button('Edit Accent color, ' + previous).tap()
      await app.getByRole('textbox', { name: 'Color value' }).fill(next)
      await button('Close color picker').tap()
    }

    await change('#3b82f6', '#ffeedd')
    await button('Save in preview').tap()
    await change('#ffeedd', '#dd3344')
    await button('Revert Accent color').tap()
    await expect(button('Edit Accent color, #ffeedd')).toExist()
    await expect(app.getByTestId('editor-status')).toHaveCount(0)
  },
  { targets: ['web'] },
)

test(
  'viewer preview recovers from failed navigation and reports the latest route in app state',
  async () => {
    const app = await open({ path, width: 520 })
    const route = app.getByRole('textbox', { name: 'Path' })
    const run = app.getByRole('button', { name: 'Run action' })
    const results = app.getByRole('button', { name: 'Results' })
    const details = app.getByRole('button', { name: 'Details' })

    await app.getByRole('tab', { name: 'Actions' }).tap()
    await expect(results).toHaveCount(0)
    await app.getByText('Navigate to route').tap()
    await route.fill('')
    await run.tap()
    await expect(app.getByRole('region', { name: 'Navigate to route result' })).toHaveCount(0)
    await route.fill('invalid')
    await run.tap()
    await expect(app.getByText('Enter a route starting with /.')).toExist()
    await expect(app.getByText('Failed')).toExist()
    await expect(details).toHaveCount(0)
    await route.fill('/settings')
    await run.tap()
    await expect(app.getByText('Enter a route starting with /.')).toHaveCount(0)
    await expect(app.getByText('Succeeded')).toExist()
    await app.getByRole('button', { name: 'Back to actions' }).tap()
    await app.getByText('Inspect app state').tap()
    await results.tap()
    await expect(app.getByRole('menuitem', { name: 'Navigate to route' })).toHaveCount(1)
    await app.getByRole('menuitem', { name: 'Inspect app state' }).tap()

    const state = app.getByRole('region', { name: 'Inspect app state result' })

    await details.tap()
    expect((await state.text()).includes('"/settings"')).toBe(true)
    await app.getByRole('button', { name: 'Hide details' }).tap()
    expect((await state.text()).includes('"/settings"')).toBe(false)
    await app.getByRole('button', { name: 'Dismiss' }).tap()
    await expect(state).toHaveCount(0)
    await app.getByRole('tab', { name: 'Logs' }).tap()
    await app.getByRole('textbox', { name: 'Find in logs' }).fill('error [actions]')
    await expect(app.getByText('[actions] Navigate to route')).toHaveCount(1)
  },
  { targets: ['web'] },
)

test(
  'viewer preview keeps immediate action results scoped to the chosen session',
  async () => {
    const app = await open({ path, width: 520 })
    const results = app.getByRole('button', { name: 'Results' })

    await app.getByRole('tab', { name: 'Actions' }).tap()
    for (const [title, field] of [
      ['Reload app', 'reloaded'],
      ['Check readiness', 'ready'],
    ]) {
      await app.getByText(title).tap()
      await results.tap()
      await app.getByRole('menuitem', { name: title }).tap()
      await app.getByRole('button', { name: 'Details' }).tap()

      const outcome = app.getByRole('region', { name: `${title} result` })

      expect((await outcome.text()).includes(`"${field}": true`)).toBe(true)
      await app.getByRole('button', { name: 'Dismiss' }).tap()
    }

    await app.getByRole('tab', { name: 'Sessions' }).tap()

    const diagnostics = app.getByRole('button', { name: 'Diagnostics' })

    await diagnostics.tap()
    await expect(app.getByText('Sample backend')).toExist()
    await diagnostics.tap()
    await expect(app.getByText('Sample backend')).toHaveCount(0)
    await app.getByRole('button', { name: 'One Sandbox iOS' }).tap()
    await expect(app.getByRole('button', { name: 'App session, iOS One Sandbox' })).toExist()
    await app.getByRole('tab', { name: 'Actions' }).tap()
    await expect(results).toHaveCount(0)
    await app.getByRole('button', { name: 'App session, iOS One Sandbox' }).tap()
    await app.getByRole('menuitem', { name: 'One Sandbox Web' }).tap()
    await results.tap()
    await expect(app.getByRole('menuitem', { name: 'Check readiness' })).toExist()
    await expect(app.getByRole('menuitem', { name: 'Reload app' })).toExist()
  },
  { targets: ['web'] },
)

test(
  'viewer preview copies the project path and selected log and clears selection on search',
  async () => {
    const app = await open({ path, width: 400, height: 380, clipboard: '' })

    await expect(app.getByText('Preview')).toExist()
    await app.getByRole('button', { name: 'Copy project path' }).tap()
    await expect(app.getByRole('button', { name: 'Path copied' })).toExist()
    await app.getByRole('tab', { name: 'Logs' }).tap()

    const search = app.getByRole('textbox', { name: 'Find in logs' })
    const copy = app.getByRole('button', { name: 'Copy 1 row' })

    await expect(copy).toHaveCount(0)
    await search.fill(' WARN ')
    await app.getByText('[sandbox] Using sample data for the activity feed').tap()
    await copy.tap()
    await expect(app.getByText('Copied')).toExist()
    await search.fill('503')
    await expect(copy).toHaveCount(0)
    await expect(app.getByText('Copied')).toHaveCount(0)
    await expect(app.getByText('[app] Ready')).toHaveCount(0)
    await expect(
      app.getByText('[sandbox] Example request failed GET /api/activity → 503'),
    ).toExist()

    await search.fill('no matching text')
    await expect(app.getByText('No matching log records.')).toExist()
    await search.fill('')
    await app.getByText('[app] Ready').tap()
    await app.getByRole('button', { name: 'Clear logs' }).tap()
    await expect(copy).toHaveCount(0)
    await expect(app.getByText('No log records yet.')).toExist()
    await app.getByRole('tab', { name: 'Actions' }).tap()
    await app.getByText('Check readiness').tap()
    await app.getByRole('tab', { name: 'Logs' }).tap()
    await expect(app.getByText('[actions] Check readiness')).toExist()
    await expect(app.getByText('[app] Ready')).toHaveCount(0)
  },
  { targets: ['web'] },
)

test(
  'viewer preview inspects classes, path and props and restores property drafts for each element',
  async () => {
    const app = await open({ path, width: 400, height: 440, appearance: 'dark' })
    const picker = app.getByRole('button', { name: 'Pick element' })
    const filter = app.getByRole('textbox', { name: 'Filter properties' })
    const status = app.getByTestId('editor-status')

    await app.getByRole('tab', { name: 'Styles' }).tap()
    await app.getByText('HomeScreen').tap()
    await expect(app.getByText('home content')).toExist()
    await expect(app.getByText('html > body > main#home')).toExist()
    await expect(app.getByText('No tweaks registered.')).toHaveCount(0)
    await expect(app.getByText('"Home"')).toExist()
    await filter.fill(' GAP ')
    await expect(app.getByText('"Home"')).toHaveCount(0)

    const gap = app.getByRole('textbox', { name: 'gap' })

    await filter.fill('12px gap')
    await expect(gap).toExist()
    await gap.fill('2')
    await gap.fill('24px')
    await expect(gap).toExist()
    await filter.fill('12px')
    await expect(gap).toHaveCount(0)
    await filter.fill('24px')
    await expect(gap).toExist()
    await expect(status).toHaveText('1 unsaved change')
    await filter.fill('missing-prop')
    await expect(app.getByText('No properties match your filter.')).toExist()
    await app.getByRole('button', { name: 'Clear filter' }).tap()
    await expect(app.getByText('"Home"')).toExist()
    await expect(app.getByText('html > body > main#home')).toExist()
    await expect(app.getByRole('textbox', { name: 'gap' })).toExist()
    await expect(status).toHaveText('1 unsaved change')
    await filter.fill('missing-prop')
    await picker.tap()
    await app.getByRole('menuitem', { name: 'PrimaryButton button#continue' }).tap()
    await expect(app.getByText('button primary')).toHaveCount(0)
    await expect(app.getByText('"Continue"')).toExist()
    await expect(app.getByText('"primary"')).toExist()
    await expect(app.getByRole('textbox', { name: 'background-color' })).toExist()
    await expect(status).toHaveCount(0)
    await picker.tap()
    await app.getByRole('menuitem', { name: 'HomeScreen main#home' }).tap()
    await expect(status).toHaveText('1 unsaved change')
    await app.getByRole('button', { name: 'Revert gap' }).tap()
    await expect(status).toHaveCount(0)
  },
  { targets: ['web'] },
)

test(
  'viewer preview updates existing styles, reverts additions and scopes saved properties by app',
  async () => {
    const app = await open({ path, width: 560 })
    const add = app.getByRole('button', { name: 'Add property' })
    const name = app.getByRole('textbox', { name: 'Property name' })
    const value = app.getByRole('textbox', { name: 'Property value' })
    const status = app.getByTestId('editor-status')
    const outline = app.getByRole('textbox', { name: 'outline' })

    await app.getByRole('tab', { name: 'Styles' }).tap()
    await add.tap()
    await name.fill(' padding ')
    await value.fill('10px')
    await app.getByRole('button', { name: 'Update' }).tap()
    await expect(app.getByRole('textbox', { name: 'padding' })).toHaveCount(1)
    await expect(status).toHaveText('1 unsaved change')
    await add.tap()
    await name.fill(' outline ')
    await value.fill(' none ')
    await app.getByRole('button', { name: 'Add' }).tap()
    await expect(outline).toExist()
    await expect(status).toHaveText('2 unsaved changes')
    await app.getByRole('button', { name: 'Revert outline' }).tap()
    await expect(outline).toHaveCount(0)
    await add.tap()
    await name.fill('outline')
    await value.fill('none')
    await app.getByRole('button', { name: 'Add' }).tap()
    await app.getByRole('button', { name: 'Save in preview' }).tap()
    await expect(status).toHaveText('Saved in this preview')
    await add.tap()
    await name.fill('incomplete')
    await app.getByRole('button', { name: 'App session, Web One Sandbox' }).tap()
    await app.getByRole('menuitem', { name: 'One Sandbox iOS' }).tap()
    await expect(name).toHaveCount(0)
    await expect(outline).toHaveCount(0)
    await expect(status).toHaveCount(0)
    await app.getByRole('button', { name: 'App session, iOS One Sandbox' }).tap()
    await app.getByRole('menuitem', { name: 'One Sandbox Web' }).tap()
    await expect(name).toExist()
    await app.getByRole('button', { name: 'Cancel' }).tap()
    await expect(outline).toExist()
    await outline.fill('solid')
    await app.getByRole('button', { name: 'Revert' }).tap()
    await expect(outline).toExist()
    await expect(status).toHaveCount(0)
  },
  { targets: ['web'] },
)

test(
  'viewer preview replaces a stale result when another action runs',
  async () => {
    const app = await open({ path, width: 380, height: 360, clipboard: '' })
    const oldResult = app.getByRole('region', { name: 'Reload app result' })
    const newResult = app.getByRole('region', { name: 'Check readiness result' })

    await app.getByRole('tab', { name: 'Actions' }).tap()
    await app.getByText('Reload app').tap()
    await app.getByRole('button', { name: 'Results' }).tap()
    await app.getByRole('menuitem', { name: 'Reload app' }).tap()
    await expect(oldResult).toExist()
    await app.getByText('Check readiness').tap()
    await expect(oldResult).toHaveCount(0)
    await expect(newResult).toExist()
    await expect(app.getByText('Check readiness · Succeeded')).toExist()
    await app.getByRole('button', { name: 'Details' }).tap()
    expect((await newResult.text()).includes('"ready": true')).toBe(true)
    await app.getByRole('button', { name: 'Copy result' }).tap()
    await expect(app.getByRole('button', { name: 'Result copied' })).toExist()
  },
  { targets: ['web'] },
)

test(
  'viewer preview updates CSS names without merging distinct custom properties',
  async () => {
    const app = await open({ path, width: 380, height: 420 })
    const tap = (name: string) => app.getByRole('button', { name }).tap()
    const field = (name: string) => app.getByRole('textbox', { name })

    await app.getByRole('tab', { name: 'Styles' }).tap()
    await tap('Add property')
    await field('Property name').fill(' PADDING ')
    await field('Property value').fill('8px')
    await tap('Update')
    await expect(field('PADDING')).toHaveCount(0)
    await expect(field('padding')).toHaveCount(1)

    for (const name of ['--Accent', '--accent']) {
      await tap('Add property')
      await field('Property name').fill(name)
      await field('Property value').fill('red')
      await tap('Add')
    }

    await expect(app.getByTestId('editor-status')).toHaveText('3 unsaved changes')
    await tap('Save in preview')
    await expect(field('--Accent')).toExist()
    await expect(field('--accent')).toExist()
  },
  { targets: ['web'] },
)

test(
  'viewer preview keeps unfinished properties with their element until added or discarded',
  async () => {
    const app = await open({ path: path + '?inputs=ime', width: 520, height: 600 })
    const button = (name: string) => app.getByRole('button', { name })
    const field = (name: string) => app.getByRole('textbox', { name })
    const pick = async (name: string) => {
      await button('Pick element').tap()
      await app.getByRole('menuitem', { name }).tap()
    }

    await app.getByRole('tab', { name: 'Styles' }).tap()
    await field('gap').fill('18px')
    await button('Add property').tap()
    await button('End').tap()
    await expect(app.getByTestId('focus')).toHaveText('Property name')
    await field('Property name').fill('opacity')
    await field('Property value').fill('0.8')
    await expect(button('Save in preview')).toHaveCount(0)
    await expect(app.getByText('Finish or cancel this property before saving.')).toExist()
    await pick('PrimaryButton button#continue')
    await expect(field('Property name')).toHaveCount(0)
    await button('Add property').tap()
    await field('Property name').fill('width')
    await button('IME Escape').tap()
    await expect(field('Property name')).toExist()
    await button('Escape').tap()
    await expect(field('Property name')).toHaveCount(0)
    await pick('HomeScreen main#home')
    await button('Add').tap()
    await expect(field('opacity')).toExist()
    await expect(app.getByTestId('editor-status')).toHaveText('2 unsaved changes')
    await button('Save in preview').tap()
    await button('Add property').tap()
    await expect(app.getByTestId('editor-status')).toHaveCount(0)
    await button('Cancel').tap()
    await expect(app.getByTestId('editor-status')).toHaveText('Saved in this preview')
  },
  { targets: ['web'] },
)

test(
  'sample actions filter by group and command ID',
  async () => {
    const app = await open({ path, width: 380, height: 480 })
    const filter = app.getByRole('textbox', { name: 'Filter actions' })

    await app.getByRole('tab', { name: 'Actions' }).tap()
    await filter.fill('diagnostics')
    await expect(app.getByText('Check readiness')).toExist()
    await expect(app.getByText('Reload app')).toHaveCount(0)
    await filter.fill('ready diagnostics')
    await expect(app.getByText('Check readiness')).toExist()
    await expect(app.getByText('Emit log message')).toHaveCount(0)
  },
  { targets: ['web'] },
)

test(
  'sample action drafts stay with their session through failure, discard and success',
  async () => {
    const app = await open({ path, width: 420, height: 610 })
    const button = (name: string) => app.getByRole('button', { name })
    const route = app.getByRole('textbox', { name: 'Path' })
    const navigate = app.getByText('Navigate to route')
    const discard = button('Discard draft')
    const back = button('Back to actions')
    const run = button('Run action')

    await app.getByRole('tab', { name: 'Actions' }).tap()
    await navigate.tap()
    await route.fill('invalid')
    await run.tap()
    await back.tap()
    await button('Configure Navigate to route, Failed').tap()
    await route.fill('/corrected')
    await back.tap()
    await button('Configure Navigate to route, Draft').tap()
    await discard.tap()
    await expect(app.getByText('Enter a route starting with /.')).toHaveCount(0)
    await run.tap()
    await expect(app.getByText('Succeeded')).toExist()
    await route.fill('/draft')
    await expect(app.getByText('Succeeded')).toHaveCount(0)
    await button('App session, Web One Sandbox').tap()
    await app.getByRole('menuitem', { name: 'One Sandbox iOS' }).tap()
    await navigate.tap()
    await expect(discard).toHaveCount(0)
    await button('App session, iOS One Sandbox').tap()
    await app.getByRole('menuitem', { name: 'One Sandbox Web' }).tap()
    await navigate.tap()
    await expect(discard).toExist()
    await run.tap()
    await expect(discard).toHaveCount(0)
    await button('Details').tap()

    const result = app.getByRole('region', { name: 'Navigate to route result' })

    expect((await result.text()).includes('/draft')).toBe(true)
  },
  { targets: ['web'] },
)

test(
  'the project path can be copied directly after clipboard access is restored',
  async () => {
    const app = await open({ path: path + '?inputs=clipboard', width: 380, height: 480 })
    const copy = app.getByRole('button', { name: 'Copy project path' })
    const failure = app.getByText('Could not copy path')

    await copy.tap()
    await expect(failure).toExist()
    await copy.tap()
    await expect(failure).toHaveCount(0)
    await expect(app.getByTestId('panel-metrics')).toHaveText('/projects/one-sandbox')
    await expect(app.getByRole('button', { name: 'Path copied' })).toExist()
    await app.clock.advance(2600)
    await expect(copy).toExist()
  },
  { targets: ['web'] },
)

test(
  'multiline style values preserve whitespace when adding, editing and reverting a property',
  async () => {
    const app = await open({ path: path + '?inputs=ime', width: 380, height: 660 })
    const tap = (name: string) => app.getByRole('button', { name }).tap()
    const field = (name: string) => app.getByRole('textbox', { name })
    const filter = field('Filter properties')

    await app.getByRole('tab', { name: 'Styles' }).tap()
    await tap('Add property')
    await field('Property value').tap()
    await tap('Enter')
    await expect(app.getByTestId('focus')).toHaveText('Property name')
    await field('Property name').fill('grid-template-columns')
    await tap('IME Enter')
    await expect(app.getByTestId('focus')).toHaveText('Property name')
    await tap('Enter')
    await expect(app.getByTestId('focus')).toHaveText('Property value')
    await field('Property value').fill('180px\n1fr')
    await tap('IME Enter')
    await expect(field('Property value')).toExist()
    await tap('Enter')
    await tap('Save in preview')
    await filter.fill('180px1fr')
    await expect(field('grid-template-columns')).toHaveCount(0)
    await filter.fill('180px 1fr')
    await tap('Measure panel')
    expect((await app.getByTestId('panel-metrics').text()).includes('textarea 38/12px')).toBe(true)
    await field('grid-template-columns').fill('200px\n2fr')
    await tap('Save in preview')
    await filter.fill('200px2fr')
    await expect(field('grid-template-columns')).toHaveCount(0)
    await filter.fill('200px 2fr')
    await field('grid-template-columns').fill('none')
    await tap('Revert grid-template-columns')
    await expect(app.getByTestId('editor-status')).toHaveCount(0)
  },
  { targets: ['web'] },
)
