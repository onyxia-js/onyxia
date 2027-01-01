import { expect, open, test } from 'one/test'

async function live(tab: string, width = 420, height = 740) {
  const app = await open({ path: '/devtools-live', width, height })
  const select = (name: string) => app.getByRole('tab', { name }).tap()
  const button = (name: string) => app.getByRole('button', { name })
  const field = (name: string) => app.getByRole('textbox', { name })

  await select(tab)
  return {
    app,
    select,
    button,
    field,
    overrides: (values: Record<string, unknown>) =>
      expect(app.getByTestId('overrides')).toHaveText(JSON.stringify(values)),
  }
}

test(
  'a second tweak confirmation gets its own full timeout',
  async () => {
    const { app, button } = await live('Tweaks')

    await button('Increase Step').tap()
    await app.clock.advance(50)
    await expect(app.getByText('Step set to 3')).toExist()
    await app.clock.advance(1500)
    await button('Increase Step').tap()
    // settle() would also run the confirmation timeout on the headless clock.
    await app.clock.advance(1200)
    await expect(app.getByText('Step set to 4')).toExist()
    await app.clock.advance(1400)
    await expect(app.getByText('Step set to 4')).toHaveCount(0)
    await button('Hold next update').tap()
    await button('Increase Step').tap()
    await app.clock.advance(50)
    await button('Reject update').tap()
    await app.clock.advance(2600)
    await expect(app.getByText('Update rejected.')).toExist()
  },
  { targets: ['headless'] },
)

test(
  'live panels validate, apply and revert number edits across tabs',
  async () => {
    const { app, select, field, button, overrides } = await live('Tweaks')
    const query = field('Filter tweaks')

    await query.fill('unknown')
    await expect(app.getByText('No tweaks match your filter.')).toExist()
    await query.fill('COUNTER')
    await expect(field('Title')).toHaveCount(0)
    await field('Step').fill('6')
    await button('Apply Step').tap()
    await expect(app.getByRole('alert')).toHaveText('Enter a number no greater than 5.')
    await field('Step').fill('3')
    await button('Apply Step').tap()
    await expect(app.getByRole('alert')).toHaveCount(0)
    await expect(app.getByText('Step set to 3')).toExist()
    await overrides({ step: 3 })
    await button('Increase Step').tap()
    await overrides({ step: 4 })
    await expect(app.getByText('Step set to 4')).toExist()
    await button('Decrease Step').tap()
    await overrides({ step: 3 })
    await expect(field('Title')).toHaveCount(0)
    await select('Logs')
    await select('Tweaks')
    await expect(field('Title')).toHaveCount(0)
    await button('Revert Step').tap()
    await expect(app.getByText('Reverted Step')).toExist()
    await overrides({})
    await expect(app.getByRole('slider', { name: 'Adjust Step' })).toExist()
  },
  { targets: ['web'] },
)

test(
  'a rejected tweak clears its error only when its own draft changes or is discarded',
  async () => {
    const { app, field, button, overrides } = await live('Tweaks')
    const error = app.getByText('Update rejected.')

    for (const name of ['Step', 'Title']) {
      await field(name).fill('4')
      await button('Hold next update').tap()
      await button(`Apply ${name}`).tap()
      await button('Reject update').tap()
      await expect(error).toExist()
      if (name === 'Step') {
        await field('Title').fill('Unrelated')
        await expect(error).toExist()
        await field('Step').fill('3')
      } else {
        await button('Discard Title draft').tap()
      }

      await expect(error).toHaveCount(0)
      await overrides({})
    }
  },
  { targets: ['web'] },
)

test(
  'live edits can be retried after rejection and preserve newer typing during a slow reply',
  async () => {
    const { app, field, button, overrides } = await live('Tweaks')
    const title = field('Title')
    const apply = button('Apply Title')

    await button('Hold next update').tap()
    await title.fill('Quarterly results')
    await apply.tap()
    await expect(app.getByText('Updating Title…')).toExist()
    await button('Reject update').tap()
    await expect(app.getByText('Update rejected.')).toExist()
    await overrides({})

    await button('Hold next update').tap()
    await apply.tap()
    await expect(app.getByText('Updating Title…')).toExist()
    await title.fill('Annual results')
    await button('Accept update').tap()
    await overrides({ title: 'Quarterly results' })
    await expect(app.getByText('Updated Title')).toExist()
    await apply.tap()
    await overrides({ title: 'Annual results' })
  },
  { targets: ['web'] },
)

test(
  'live panels report rejected edits and show structured tweak editors',
  async () => {
    const { app, field, button, overrides } = await live('Tweaks')

    await field('Title').fill('')
    await button('Apply Title').tap()
    await expect(app.getByText('Title cannot be empty.')).toExist()
    await field('Title').fill('Leaderboard')
    await button('Apply Title').tap()
    await overrides({ title: 'Leaderboard' })
    await expect(app.getByText('Updated Title')).toExist()
    await expect(app.getByText('Title cannot be empty.')).toHaveCount(0)
    await button('Revert Title').tap()
    await app.getByRole('switch', { name: 'Bold' }).tap()
    await overrides({ bold: true })
    await expect(app.getByText('Bold turned on')).toExist()
    await button('Revert Bold').tap()

    const size = app.getByRole('combobox', { name: 'Size' })

    await size.tap()
    await app.getByRole('option', { name: '2' }).tap()
    await overrides({ size: 2 })
    await size.tap()
    await field('Filter tweaks').tap()
    await expect(app.getByRole('option', { name: 'auto' })).toHaveCount(0)
    await overrides({ size: 2 })
    await button('Revert Size').tap()
    await overrides({})
    await expect(app.getByRole('group', { name: 'Offset' })).toExist()
    await field('X').fill('4')
    await field('Y').tap()
    await overrides({ offset: { x: 4, y: 0 } })
    await expect(app.getByText('Updated Offset')).toExist()
    await button('Revert Offset').tap()
    await field('X1').fill('0.7')
    await field('Y1').tap()
    await overrides({ curve: [0.7, 0.1, 0.25, 1] })
    await button('Revert Curve').tap()
    await field('Damping').fill('27')
    await field('Stiffness').tap()
    await overrides({ bounce: { stiffness: 170, damping: 27 } })
    await button('Revert Bounce').tap()
    await overrides({})
    await button('Replay Curve').tap()
    await button('Replay Bounce').tap()
    await button('Edit Accent, #2563eb').tap()
    await field('Color value').fill('#123456')
    await field('Filter tweaks').tap()
    await overrides({ accent: '#123456' })
  },
  { targets: ['web'] },
)

test(
  'live panels validate action arguments, reveal results and surface failures',
  async () => {
    const { app, button, field } = await live('Actions')
    const run = button('Run Save')

    await expect(button('Run Publish, Sign in first')).toExist()
    await button('Run Refresh').tap()
    await expect(button('Run Refresh, Failed')).toExist()
    await expect(app.getByText('Network offline')).toExist()
    await button('Dismiss').tap()
    await button('Configure Save').tap()
    await run.tap()
    await expect(app.getByRole('alert')).toHaveText('Enter text.')

    const args = field('title')

    await args.fill('High score')
    await run.tap()
    await button('Details').tap()
    await expect(app.getByText('{\n  "title": "High score"\n}')).toExist()
    await button('Hide details').tap()
    await button('Back to actions').tap()
    await expect(button('Configure Save, Succeeded')).toExist()
    await button('Results').tap()
    await app.getByRole('menuitem', { name: 'Refresh' }).tap()
    await expect(app.getByText('Network offline')).toExist()
  },
  { targets: ['web'] },
)

test(
  'live panels keep old action results out of a new draft and let users inspect history',
  async () => {
    const { app, button, field } = await live('Actions')
    const args = field('title')

    await button('Configure Save').tap()
    await args.fill('First')
    await button('Run Save').tap()
    await button('Details').tap()
    await args.fill('')
    await expect(button('Hide details')).toHaveCount(0)
    await button('Run Save').tap()
    await expect(app.getByRole('alert')).toHaveText('Enter text.')
    await expect(app.getByText('Succeeded')).toHaveCount(0)
    await button('Back to actions').tap()
    await button('Results').tap()
    await app.getByRole('menuitem', { name: 'Save' }).tap()
    await button('Details').tap()
    await expect(app.getByText('{\n  "title": "First"\n}')).toExist()
    await button('Configure Save, Draft').tap()
    await expect(button('Details')).toHaveCount(0)
    await expect(button('Hide details')).toHaveCount(0)
  },
  { targets: ['web'] },
)

test(
  'live panels show pending actions and keep the latest result after leaving the editor',
  async () => {
    const { app, button, field } = await live('Actions')

    await button('Configure Save').tap()
    await field('title').fill('Queued')
    await button('Hold next update').tap()
    await button('Run Save').tap()
    await expect(app.getByRole('status', { name: 'Running Save…' })).toExist()
    await button('Back to actions').tap()
    await expect(button('Configure Save, Running')).toExist()
    await button('Reject update').tap()
    await expect(app.getByText('Update rejected.')).toExist()
    await expect(button('Configure Save, Failed')).toExist()
    await button('Configure Save, Failed').tap()
    await button('Run Save').tap()
    await button('Details').tap()
    await expect(app.getByText('{\n  "title": "Queued"\n}')).toExist()
    await field('title').fill('Again')
    await button('Hold next update').tap()
    await button('Run Save').tap()
    await button('Reject update').tap()
    await expect(app.getByText('Update rejected.')).toExist()
    await field('title').fill('Updated')
    await button('Back to actions').tap()
    await expect(button('Configure Save, Draft')).toExist()
    await button('Results').tap()
    await app.getByRole('menuitem', { name: 'Save' }).tap()
    await expect(app.getByText('Update rejected.')).toExist()
    await button('Configure Save, Draft').tap()
    await button('Run Save').tap()
    await button('Details').tap()
    await expect(app.getByText('{\n  "title": "Updated"\n}')).toExist()
  },
  { targets: ['web'] },
)

test(
  'live panels close a removed action instead of reopening an obsolete draft on remount',
  async () => {
    const { app, button, field } = await live('Actions')

    await button('Configure Save').tap()
    await field('title').fill('Old editor')
    await button('Unmount example').tap()
    await expect(app.getByText('No registered actions.')).toExist()
    await button('Mount example').tap()
    await expect(button('Configure Save')).toExist()
    await expect(field('title')).toHaveCount(0)
  },
  { targets: ['web'] },
)

test(
  'live panels inspect selected tweaks, nested props and matching style calls',
  async () => {
    const { app, button, field, overrides } = await live('Styles', 380, 640)
    const css = field('Filter CSS calls')

    const classes = button('Classes at Header.tsx:2')
    const banner = app.getByText('banner d_flex items_center justify_space-between gap_3 px_4 py_2')

    await expect(banner).toHaveCount(0)
    await classes.tap()
    await expect(banner).toExist()
    await classes.tap()
    await expect(banner).toHaveCount(0)
    await css.fill('BANNER')
    await expect(banner).toExist()
    await expect(app.getByText('Header.tsx:2')).toExist()
    await expect(app.getByText('Counter.tsx:4')).toHaveCount(0)
    await css.fill('flex  BANNER Header.tsx')
    await expect(banner).toExist()
    await expect(app.getByText('Counter.tsx:4')).toHaveCount(0)
    await css.fill('missing')
    await expect(app.getByText('No CSS calls match your filter.')).toExist()
    await button('Pick element').tap()
    await button('Cancel pick').tap()
    await css.fill('Header banner')
    await button('Pick element').tap()
    await button('Select badge in app').tap()
    await expect(app.getByText('ScoreBadge')).toExist()
    await expect(app.getByRole('heading', { name: 'Counter' })).toHaveCount(0)
    await expect(app.getByText('Counter.tsx:4')).toExist()
    await expect(app.getByText('Header.tsx:2')).toHaveCount(0)
    await button('Increase Step').tap()
    await overrides({ step: 3 })
    await button('theme Object (3)').tap()
    await expect(button('overrides Object (0)')).toHaveCount(0)
    await expect(button('shadows Array (0)')).toHaveCount(0)
    await expect(app.getByText('{}')).toExist()
    await expect(app.getByText('[]')).toExist()
    await expect(app.getByText('"warm"')).toExist()
    await button('counts Array (2)').tap()
    await expect(app.getByText('17')).toExist()
    await button('Revert Step').tap()
    await expect(app.getByText('Reverted Step')).toExist()
    await overrides({})
    await field('Filter computed styles').fill('INLINE')
    await expect(app.getByText('inline-block')).toExist()
    await expect(app.getByText('16px')).toHaveCount(0)
    await field('Filter computed styles').fill('16px PAD')
    await expect(app.getByText('16px')).toExist()
    await expect(app.getByText('inline-block')).toHaveCount(0)
    await field('Filter computed styles').fill('missing')
    await expect(app.getByText('No computed styles match your filter.')).toExist()
    await button('Pick element').tap()
    await button('Cancel pick').tap()
    await expect(app.getByText('ScoreBadge')).toExist()
    await button('Clear selection').tap()
    await expect(css).toExist()
    await expect(banner).toExist()
    await expect(app.getByText('Counter.tsx:4')).toHaveCount(0)
    await button('Clear filter').tap()
    await expect(app.getByText('Counter.tsx:4')).toExist()
  },
  { targets: ['web'] },
)

test(
  'log search finds timestamps and opens the selected match without erasing history',
  async () => {
    const { app, button, field } = await live('Logs')
    const search = field('Find in logs')
    const context = button('Show in context')

    await search.fill('10:15')
    await expect(app.getByText('3 matches')).toExist()
    await expect(context).toHaveCount(0)
    await expect(button('Clear logs')).toHaveCount(0)
    await button('10:15:01 warn: Slow refresh').tap()
    await context.tap()
    await expect(button('Copy 1 row')).toExist()
    await expect(button('Jump to latest logs')).toExist()
    await search.fill('refresh WARN 10:15')
    await expect(app.getByText('1 match')).toExist()
    await expect(button('10:15:01 warn: Slow refresh')).toExist()
    await search.fill('10:15:01')
    await expect(app.getByText('1 match')).toExist()
    await expect(app.getByText('Request failed')).toHaveCount(0)
    await context.tap()
    await expect(app.getByText('Request failed')).toExist()
    await search.fill('missing')
    await expect(app.getByText('0 matches')).toExist()
    await button('Clear filter').tap()
    await expect(app.getByText('Slow refresh')).toExist()
    await expect(app.getByText('Counter mounted')).toExist()
    await expect(app.getByText('Request failed')).toExist()
    await expect(button('Clear logs')).toExist()
  },
  { targets: ['web'] },
)

test(
  'live panels filter, select and clear logs',
  async () => {
    const { app, button, field } = await live('Logs')
    const search = field('Find in logs')

    await search.fill('WARN')
    await expect(button('10:15:00 info: Counter mounted')).toHaveCount(0)
    await button('10:15:01 warn: Slow refresh').tap()
    await button('Copy 1 row').tap()
    await expect(app.getByText('Copied')).toExist()
    await search.fill('missing')
    await expect(button('Copy 1 row')).toHaveCount(0)
    await expect(app.getByText('No matching log records.')).toExist()
    await search.fill('')
    await button('Clear logs').tap()
    await expect(app.getByText('No log records yet.')).toExist()
  },
  { targets: ['web'] },
)

test(
  'live panels capture a browser element without activating it and release the picker',
  async () => {
    const { app, button, field } = await live('Styles')

    await button('Pick element').tap()
    await button('Start browser pick').tap()
    await button('Clicked 0').tap()
    await expect(app.getByText('button#target')).toExist()
    await expect(app.getByText('No tweaks registered.')).toHaveCount(0)
    await expect(app.getByText('No props registered.')).toHaveCount(0)
    await field('Filter computed styles').fill('font-size')
    await expect(app.getByText('font-size')).toExist()
    await button('Clear selection').tap()
    await button('Clicked 0').tap()
    await expect(button('Clicked 1')).toExist()
  },
  { targets: ['web'] },
)

test(
  'live panels reflect unmounted controls and recover after a rejected pick',
  async () => {
    const { app, select, button } = await live('Tweaks')

    await button('Unmount example').tap()
    await expect(app.getByText('No mounted tweaks.')).toExist()
    await expect(app.getByRole('textbox', { name: 'Filter tweaks' })).toHaveCount(0)
    await select('Actions')
    await expect(app.getByText('No registered actions.')).toExist()
    await select('Styles')
    await button('Pick element').tap()
    await expect(app.getByText('Element picking is unavailable.')).toExist()
    await button('Mount example').tap()
    await button('Pick element').tap()
    await expect(app.getByText('Element picking is unavailable.')).toHaveCount(0)
    await button('Cancel pick').tap()
    await select('Tweaks')
    await expect(button('Increase Step')).toExist()
  },
  { targets: ['web'] },
)

test(
  'filtering live tweaks preserves unfinished values and validation until unmount',
  async () => {
    const { app, field, button, overrides } = await live('Tweaks')
    const search = field('Filter tweaks')
    const alert = app.getByRole('alert')

    await field('Title').fill('Season standings')
    await search.fill('counter')
    await expect(field('Title')).toHaveCount(0)
    await field('Step').fill('9')
    await button('Apply Step').tap()
    await expect(alert).toHaveText('Enter a number no greater than 5.')
    await search.fill('title')
    await expect(app.getByRole('heading', { name: 'General' })).toHaveCount(0)
    await expect(alert).toHaveCount(0)
    await button('Apply Title').tap()
    await overrides({ title: 'Season standings' })
    await search.fill('step  COUNTER')
    await expect(alert).toHaveText('Enter a number no greater than 5.')
    await search.fill('missing')
    await expect(app.getByText('No tweaks match your filter.')).toExist()
    await button('Unmount example').tap()
    await expect(app.getByText('No mounted tweaks.')).toExist()
    await button('Clear filter').tap()
    await expect(search).toHaveCount(0)
    await button('Mount example').tap()
    await expect(search).toExist()
    await expect(field('Step')).toExist()
    await expect(alert).toHaveCount(0)
  },
  { targets: ['web'] },
)

test(
  'a rejected live revert keeps the unsaved edit available to apply',
  async () => {
    const { app, field, button, overrides } = await live('Tweaks')

    await field('Title').fill('First edition')
    await button('Apply Title').tap()
    await overrides({ title: 'First edition' })
    await field('Title').fill('Second edition')
    await button('Hold next update').tap()
    await button('Revert Title').tap()
    await button('Reject update').tap()
    await expect(app.getByText('Update rejected.')).toExist()
    await overrides({ title: 'First edition' })
    await button('Apply Title').tap()
    await overrides({ title: 'Second edition' })
  },
  { targets: ['web'] },
)

test(
  'decimal step buttons reach both endpoints and report the exact values',
  async () => {
    const { app, button, field, overrides } = await live('Tweaks')
    const down = button('Decrease Opacity')

    await down.tap()
    await overrides({ opacity: 0.1 })
    await down.tap()
    await overrides({ opacity: 0 })
    await button('Revert Opacity').tap()
    await button('Increase Opacity').tap()
    await overrides({ opacity: 0.3 })
    await expect(app.getByText('Opacity set to 0.3')).toExist()
    await down.tap()
    await overrides({ opacity: 0.2 })
    await field('Opacity').fill('0.105')
    await button('Apply Opacity').tap()
    await button('Increase Opacity').tap()
    await overrides({ opacity: 0.205 })
  },
  { targets: ['web'] },
)

test(
  'remounted actions do not inherit old outcomes or pending replies',
  async () => {
    const { app, button, field } = await live('Actions')
    const configure = button('Configure Save')
    const remount = async () => {
      await button('Unmount example').tap()
      await expect(app.getByText('No registered actions.')).toExist()
      await button('Mount example').tap()
    }

    await button('Run Refresh').tap()
    await expect(app.getByText('Network offline')).toExist()
    await remount()
    await expect(app.getByText('Network offline')).toHaveCount(0)
    await expect(button('Results')).toHaveCount(0)
    await configure.tap()
    await field('title').fill('Previous page')
    await button('Hold next update').tap()
    await button('Run Save').tap()
    await expect(app.getByRole('status', { name: 'Running Save…' })).toExist()
    await remount()
    await expect(configure).toExist()
    await configure.tap()
    await field('title').fill('New page')
    await button('Run Save').tap()
    await button('Accept update').tap()
    await button('Details').tap()
    await expect(app.getByText('{\n  "title": "New page"\n}')).toExist()
  },
  { targets: ['web'] },
)

test(
  'a changed tweak input type drops numeric drafts and ignores a late rejection',
  async () => {
    const app = await open({ path: '/devtools-live?inputs=tweak-type', width: 420, height: 740 })
    const button = (name: string) => app.getByRole('button', { name })
    const step = app.getByRole('textbox', { name: 'Step' })

    await app.getByRole('tab', { name: 'Tweaks' }).tap()
    await step.fill('3')
    await button('Hold next update').tap()
    await button('Apply Step').tap()
    await expect(app.getByText('Updating Step…')).toExist()
    await button('Change step to text').tap()
    await expect(button('Discard Step draft')).toHaveCount(0)
    await expect(app.getByText('Updating Step…')).toHaveCount(0)
    await step.fill('Medium')
    await button('Reject update').tap()
    await expect(app.getByText('Update rejected.')).toHaveCount(0)
    await button('Apply Step').tap()
    await expect(app.getByTestId('overrides')).toHaveText('{"step":"Medium"}')
  },
  { targets: ['web'] },
)

test(
  'unmounting a tweak clears its feedback and releases the replacement editor',
  async () => {
    const { app, button, field, overrides } = await live('Tweaks')

    await button('Increase Step').tap()
    await expect(app.getByText('Step set to 3')).toExist()
    await button('Unmount example').tap()
    await expect(app.getByText('Step set to 3')).toHaveCount(0)
    await button('Mount example').tap()
    await button('Hold next update').tap()
    await button('Increase Step').tap()
    await expect(app.getByText('Updating Step…')).toExist()
    await button('Unmount example').tap()
    await button('Mount example').tap()
    await expect(app.getByText('Updating Step…')).toHaveCount(0)
    await field('Title').fill('New view')
    await button('Apply Title').tap()
    await button('Reject update').tap()
    await expect(app.getByText('Update rejected.')).toHaveCount(0)
    await expect(app.getByText('Updated Title')).toExist()
    await overrides({ step: 3, title: 'New view' })
  },
  { targets: ['web'] },
)

test(
  'unfinished actions survive Back independently until discarded or run',
  async () => {
    const { app, button, field } = await live('Actions')

    await button('Show argument example').tap()
    await button('Configure Save').tap()
    await field('title').fill('Second draft')
    await button('Back to actions').tap()
    await expect(button('Configure Save, Draft')).toExist()
    await button('Configure Create profiles').tap()
    await field('Profile.name').fill('Sam')
    await button('Back to actions').tap()
    await button('Configure Save, Draft').tap()
    await button('Run Save').tap()
    await button('Details').tap()
    await expect(app.getByText('{\n  "title": "Second draft",\n  "revision": 1\n}')).toExist()
    await button('Back to actions').tap()
    await expect(button('Configure Save, Succeeded')).toExist()
    await button('Configure Create profiles, Draft').tap()
    await button('Discard draft').tap()
    await button('Run Create profiles').tap()
    await expect(app.getByText('Enter text.')).toExist()
    await button('Back to actions').tap()
    await expect(button('Configure Create profiles')).toExist()
  },
  { targets: ['web'] },
)

test(
  'changing the input fields for a live command clears its old draft and ignores late replies',
  async () => {
    const { app, button, field } = await live('Actions')
    const save = button('Configure Save')

    await save.tap()
    await field('title').fill('Old title')
    await button('Show argument example').tap()
    await expect(save).toExist()
    await save.tap()
    await expect(field('revision')).toExist()
    await button('Run Save').tap()
    await expect(app.getByText('Enter text.')).toExist()
    await field('title').fill('Revision')
    await button('Hold next update').tap()
    await button('Run Save').tap()
    await button('Hide argument example').tap()
    await save.tap()
    await field('title').fill('New title')
    await button('Run Save').tap()
    await button('Accept update').tap()
    await button('Details').tap()
    await expect(app.getByText(JSON.stringify({ title: 'New title' }, null, 2))).toExist()
  },
  { targets: ['web'] },
)

test(
  'step buttons adjust the number being edited and keep the draft after a rejected change',
  async () => {
    const { app, button, field, overrides } = await live('Tweaks')

    await field('Step').fill('4')
    await overrides({})
    await button('Increase Step').tap()
    await overrides({ step: 5 })
    await field('Opacity').fill('0.15')
    await button('Hold next update').tap()
    await button('Decrease Opacity').tap()
    await button('Reject update').tap()
    await expect(app.getByText('Update rejected.')).toExist()
    await overrides({ step: 5 })
    await button('Decrease Opacity').tap()
    await overrides({ step: 5, opacity: 0.05 })
  },
  { targets: ['web'] },
)

test(
  'action search retains the query and draft across editors and tabs',
  async () => {
    const { app, button, field } = await live('Actions')
    const filter = field('Filter actions')

    await expect(app.getByRole('heading', { name: 'General' })).toHaveCount(0)
    await filter.fill('  SAVE ')
    await expect(button('Run Refresh')).toHaveCount(0)
    await button('Configure Save').tap()
    await field('title').fill('Untouched')
    await button('Back to actions').tap()
    await app.getByRole('tab', { name: 'Logs' }).tap()
    await app.getByRole('tab', { name: 'Actions' }).tap()
    await expect(button('Run Refresh')).toHaveCount(0)
    await filter.fill('missing')
    await expect(app.getByText('No actions match your filter.')).toExist()
    await button('Clear filter').tap()
    await expect(button('Run Refresh')).toExist()
    await button('Configure Save, Draft').tap()
    await button('Run Save').tap()
    await button('Details').tap()
    await expect(app.getByText('{\n  "title": "Untouched"\n}')).toExist()
  },
  { targets: ['web'] },
)

test(
  'actions with the same title stay distinct in the list and results',
  async () => {
    const { app, button, field } = await live('Actions')

    await button('Show argument example').tap()
    await button('Run Refresh · General').tap()
    await expect(app.getByText('Network offline')).toExist()
    await button('Dismiss').tap()
    await field('Filter actions').fill('profiles refresh')
    await button('Run Refresh · Profiles').tap()
    await expect(app.getByText('Refresh · Profiles · Succeeded')).toExist()
    await button('Results').tap()
    await app.getByRole('menuitem', { name: 'Refresh · General' }).tap()
    await expect(app.getByText('Network offline')).toExist()
    await button('Clear filter').tap()
    await expect(button('Run Clear · cache.clear')).toExist()
    await expect(button('Run Clear · history.clear')).toExist()
  },
  { targets: ['web'] },
)
