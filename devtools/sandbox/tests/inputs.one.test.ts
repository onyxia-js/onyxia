import { expect, open, test } from 'one/test'

async function workspace(path = '/devtools-live') {
  const app = await open({ path: path + '?inputs', width: 580, height: 740 })
  const tap = (name: string) => app.getByRole('button', { name }).tap()
  const tab = (name: string) => app.getByRole('tab', { name }).tap()

  return { app, tap, tab }
}

test(
  'action list keys skip unavailable commands and leave commands idle until activated',
  async () => {
    const { app, tap, tab } = await workspace()
    const focus = app.getByTestId('focus')

    await tab('Actions')

    const filter = app.getByRole('textbox', { name: 'Filter actions' })

    await filter.fill('Publish')
    await tap('ArrowDown')
    await expect(focus).toHaveText('Filter actions')
    await filter.fill('Save')
    await tap('Enter')
    await expect(focus).toHaveText('Filter actions')
    await tap('ArrowDown')
    await expect(focus).toHaveText('Configure Save')
    await tap('Clear filter')
    await tap('Configure Save')
    await tap('Back to actions')
    await tap('ArrowUp')
    await expect(focus).toHaveText('Run Refresh')
    await tap('End')
    await expect(focus).toHaveText('Configure Save')
    await tap('ArrowDown')
    await expect(focus).toHaveText('Configure Save')
    await expect(app.getByRole('button', { name: 'Results' })).toHaveCount(0)
    await tap('Home')
    await expect(focus).toHaveText('Run Refresh')
  },
  { targets: ['web'] },
)

test(
  'keyboard navigates the rail, discards drafts and submits live values',
  async () => {
    const { app, tap, tab } = await workspace()

    await tab('Tweaks')
    await tap('ArrowDown')
    await expect(app.getByTestId('focus')).toHaveText('Actions')
    await tap('End')
    await expect(app.getByTestId('focus')).toHaveText('Styles')
    await tap('Home')
    await expect(app.getByTestId('focus')).toHaveText('Tweaks')

    const slider = app.getByRole('slider', { name: 'Adjust Step' })

    await slider.tap()
    await tap('End')
    await expect(app.getByTestId('overrides')).toHaveText('{"step":5}')
    await tap('Revert Step')

    const field = app.getByRole('textbox', { name: 'Title' })

    await field.fill('Abandon')
    await tap('Escape')
    await tap('Enter')
    await expect(app.getByTestId('overrides')).toHaveText('{}')
    await field.fill('Keep')
    await tap('Enter')
    await expect(app.getByTestId('overrides')).toHaveText('{"title":"Keep"}')
    await app.getByRole('combobox', { name: 'Size' }).tap()
    await app.getByRole('option', { name: 'auto' }).tap()
    await expect(app.getByTestId('overrides')).toHaveText('{"title":"Keep","size":"auto"}')
    await tab('Actions')
    await tap('Configure Save')
    await app.getByRole('textbox', { name: 'title' }).tap()
    await tap('Escape')
    await expect(app.getByRole('button', { name: 'Configure Save' })).toExist()
  },
  { targets: ['web'] },
)

test(
  'Escape from the action footer returns to the filtered draft',
  async () => {
    const { app, tap, tab } = await workspace()
    const focus = app.getByTestId('focus')

    await tab('Actions')
    await app.getByRole('textbox', { name: 'Filter actions' }).fill('save')
    await tap('Configure Save')
    await tap('Read focus')
    await expect(focus).toHaveText('title')
    await app.getByRole('textbox', { name: 'title' }).fill('Draft')
    await tap('Escape from footer')
    await expect(app.getByRole('button', { name: 'Configure Save, Draft' })).toExist()
    await tap('Read focus')
    await expect(focus).toHaveText('Configure Save, Draft')
    await expect(app.getByRole('button', { name: 'Run Refresh' })).toHaveCount(0)
  },
  { targets: ['web'] },
)

test(
  'leaving a sample action restores focus to its row',
  async () => {
    const { app, tap, tab } = await workspace('/devtools-preview')

    await tab('Actions')
    await app.getByText('Navigate to route').tap()
    await tap('Escape')
    await tap('Read focus')

    const focus = app.getByTestId('focus')

    await expect(focus).toHaveText('Configure Navigate to route')
    await tap('ArrowDown')
    await expect(focus).toHaveText('Run Inspect app state')
    await tap('ArrowDown')
    await expect(focus).toHaveText('Configure Emit log message')
    await tap('End')
    await expect(focus).toHaveText('Run Check readiness')
    await tap('Ctrl+f')
    await app.getByRole('textbox', { name: 'Filter actions' }).fill('Inspect')
    await tap('ArrowDown')
    await expect(focus).toHaveText('Run Inspect app state')
    await expect(app.getByRole('button', { name: 'Results' })).toHaveCount(0)
  },
  { targets: ['web'] },
)

test(
  'choosing the current result again reveals it after browsing other commands',
  async () => {
    for (const [path, name] of [
      ['/devtools-preview', 'Reload app'],
      ['/devtools-live', 'Refresh · General'],
    ]) {
      const app = await open({
        path: path + '?inputs=result',
        width: 380,
        height: path === '/devtools-live' ? 600 : 350,
      })

      const tap = (name: string) => app.getByRole('button', { name }).tap()
      const metrics = app.getByTestId('panel-metrics')

      if (path === '/devtools-live') {
        await tap('Show argument example')
      }

      await app.getByRole('tab', { name: 'Actions' }).tap()
      await tap('Run ' + name)
      await expect(app.getByRole('region', { name: name + ' result' })).toExist()
      await tap('End')
      await tap('Check status')
      await app.clock.advance(100)
      await expect(metrics).toHaveText('Status clipped')
      await tap('Results')
      await app.getByRole('menuitem', { name }).tap()
      await tap('Check status')
      await app.clock.advance(100)
      await expect(metrics).toHaveText('Status visible')
    }
  },
  { targets: ['web'] },
)

test(
  'log keyboard commands, range selection and jump to unfiltered context',
  async () => {
    const { app, tap, tab } = await workspace()

    await tab('Logs')
    await tap('10:15:01 warn: Slow refresh')

    await expect(app.getByRole('button', { name: 'Copy 1 row' })).toExist()
    await tap('Extend selection')
    await expect(app.getByRole('button', { name: 'Copy 2 rows' })).toExist()
    await tap('Ctrl+a')
    await expect(app.getByRole('button', { name: 'Copy 3 rows' })).toExist()
    await tap('Ctrl+c')
    await expect(app.getByText('Copied')).toExist()
    await tap('Ctrl+f')
    await expect(app.getByTestId('focus')).toHaveText('Find in logs')

    const search = app.getByRole('textbox', { name: 'Find in logs' })

    await search.fill('missing')
    await tap('Escape')
    await expect(app.getByText('Slow refresh')).toExist()
    await search.fill('warn')
    await tap('Ctrl+a')
    await expect(app.getByRole('button', { name: 'Copy 1 row' })).toHaveCount(0)

    const contextAction = app.getByRole('button', { name: 'Show in context' })

    await expect(contextAction).toExist()
    await tap('Show context')
    await expect(contextAction).toHaveCount(0)
    await expect(app.getByText('Request failed')).toExist()
    await expect(app.getByRole('button', { name: 'Copy 1 row' })).toExist()
    await tap('Jump to latest logs')
    await tap('Read focus')
    await expect(app.getByTestId('focus')).toHaveText('10:15:02 error: Request failed')
    await expect(app.getByRole('button', { name: 'Copy 1 row' })).toExist()
    await expect(app.getByRole('button', { name: 'Jump to latest logs' })).toHaveCount(0)
  },
  { targets: ['web'] },
)

test(
  'Find reaches the preview filters after switching sample sessions',
  async () => {
    const { app, tap, tab } = await workspace('/devtools-preview')
    const focus = app.getByTestId('focus')

    await tab('Tweaks')
    await tap('Ctrl+f')
    await expect(focus).toHaveText('Filter tweaks')
    await tab('Sessions')
    await tap('One Sandbox iOS')
    await tab('Styles')
    await tap('Cmd+f')
    await expect(focus).toHaveText('Filter properties')
    await tab('Logs')
    await tap('Copy project path')
    await tap('Ctrl+f')
    await expect(focus).toHaveText('Find in logs')
  },
  { targets: ['web'] },
)

test(
  'Find from the rail targets only the selected panel and follows the element picker',
  async () => {
    const { app, tap, tab } = await workspace()
    const focus = app.getByTestId('focus')
    async function find(panel: string, label: string) {
      await tab(panel)
      await tap('Cmd+f')
      await expect(focus).toHaveText(label)
    }

    await find('Logs', 'Find in logs')
    await find('Tweaks', 'Filter tweaks')
    await find('Styles', 'Filter CSS calls')
    await tap('Pick element')
    await tap('Select badge in app')
    await find('Styles', 'Filter computed styles')
    await tap('Clear selection')
    await tap('Read focus')
    await expect(focus).toHaveText('Pick element')
    await find('Styles', 'Filter CSS calls')
    await find('Actions', 'Filter actions')
    await app.getByRole('textbox', { name: 'Filter actions' }).fill('save')
    await find('Sessions', 'Sessions')
    await find('Actions', 'Filter actions')
    await expect(app.getByTestId('panel-metrics')).toHaveText('save')
    await find('Logs', 'Find in logs')
  },
  { targets: ['web'] },
)

test(
  'a pending clear keeps the picker focused and allows retry after rejection',
  async () => {
    const { app, tap, tab } = await workspace()
    const badge = app.getByText('ScoreBadge')

    await tab('Styles')
    await tap('Pick element')
    await tap('Select badge in app')
    await tap('Hold next update')
    await tap('Clear selection')
    await tap('Read focus')
    await expect(app.getByTestId('focus')).toHaveText('Pick element')
    await expect(badge).toExist()
    await tap('Reject update')
    await expect(app.getByText('Update rejected.')).toExist()
    await expect(badge).toExist()
    await tap('Clear selection')
    await expect(badge).toHaveCount(0)
    await expect(app.getByText('Update rejected.')).toHaveCount(0)
    await tap('Read focus')
    await expect(app.getByTestId('focus')).toHaveText('Pick element')
  },
  { targets: ['web'] },
)

test(
  'Escape in Styles cancels a pick and preserves the current element and filter',
  async () => {
    const { app, tap, tab } = await workspace()

    await tab('Styles')
    await tap('Pick element')
    await tap('Escape')
    await expect(app.getByRole('button', { name: 'Pick element' })).toExist()
    await tap('Pick element')
    await tap('Select badge in app')

    const filter = app.getByRole('textbox', { name: 'Filter computed styles' })

    await filter.fill('padding')
    await tap('Pick element')

    const step = app.getByRole('textbox', { name: 'Step' })

    await step.fill('4')
    await tap('Escape')
    await tap('Enter')
    await expect(app.getByTestId('overrides')).toHaveText('{}')
    await expect(app.getByRole('button', { name: 'Cancel pick' })).toExist()
    await filter.tap()
    await tap('Escape')
    await expect(app.getByRole('button', { name: 'Cancel pick' })).toHaveCount(0)
    await expect(app.getByText('ScoreBadge')).toExist()
    await expect(app.getByText('16px')).toExist()
    await expect(app.getByText('inline-block')).toHaveCount(0)
  },
  { targets: ['web'] },
)

test(
  'browser picker keeps dimensions visible on a narrow target and releases the page on Escape',
  async () => {
    const app = await open({ path: '/devtools-live?inputs', width: 380, height: 740 })
    const tap = (name: string) => app.getByRole('button', { name }).tap()
    const event = app.getByRole('textbox', { name: 'Picker event' })
    const badge = app.getByTestId('picker-badge')

    await app.getByRole('tab', { name: 'Styles' }).tap()
    await tap('Pick element')
    await tap('Start browser pick')
    await event.fill('target')

    expect(/#target\s+\d+ × \d+$/.test(await badge.text())).toBe(true)
    await event.fill('leave')
    await expect(badge).toHaveText('Hidden')
    await event.fill('long')

    expect(/#activity-.*\s+\d+ × \d+$/.test(await badge.text())).toBe(true)
    await event.fill('Escape')
    await expect(badge).toHaveText('Hidden')
    await expect(app.getByRole('button', { name: 'Pick element' })).toExist()
    await tap('Clicked 0')
    await expect(app.getByRole('button', { name: 'Clicked 1' })).toExist()
  },
  { targets: ['web'] },
)

test(
  'motion presets, handles and the XY pad send keyboard edits to the live app',
  async () => {
    const { app, tab, tap } = await workspace()
    const query = app.getByRole('textbox', { name: 'Filter tweaks' })
    const values = app.getByTestId('overrides')

    await tab('Tweaks')
    await query.fill('curve')
    await app.getByRole('combobox', { name: 'Curve preset' }).tap()
    await app.getByRole('option', { name: 'Ease in out' }).tap()
    await expect(values).toHaveText('{"curve":[0.42,0,0.58,1]}')
    await tap('Curve, first handle')
    await tap('ArrowDown')
    await expect(values).toHaveText('{"curve":[0.42,-0.01,0.58,1]}')
    await tap('Curve, second handle')
    await tap('ArrowDown')
    await expect(values).toHaveText('{"curve":[0.42,-0.01,0.58,0.99]}')
    await tap('Revert Curve')
    await query.fill('offset')
    await tap('Offset')
    await tap('ArrowDown')
    await expect(values).toHaveText('{"offset":{"x":0,"y":1}}')
    await tap('Revert Offset')
    await expect(values).toHaveText('{}')
  },
  { targets: ['web'] },
)

test(
  'the color editor keeps alpha, recovers from invalid input and reverts the accent',
  async () => {
    const app = await open({ path: '/devtools-live', width: 380, height: 500, appearance: 'dark' })
    const tap = (name: string) => app.getByRole('button', { name }).tap()
    const values = app.getByTestId('overrides')
    const query = app.getByRole('textbox', { name: 'Filter tweaks' })
    const color = app.getByRole('textbox', { name: 'Color value' })

    await app.getByRole('tab', { name: 'Tweaks' }).tap()
    await query.fill('accent')
    await tap('Edit Accent, #2563eb')
    await expect(app.getByRole('slider', { name: 'Hue' })).toExist()
    await expect(app.getByRole('slider', { name: 'Opacity' })).toExist()
    await expect(app.getByText('100%')).toExist()
    await color.fill('invalid')
    await query.tap()
    await expect(values).toHaveText('{}')
    await tap('Edit Accent, #2563eb')
    await color.fill('#22334480')
    await query.tap()
    await expect(values).toHaveText('{"accent":"#22334480"}')
    await tap('Edit Accent, #22334480')
    await expect(app.getByText('50%')).toExist()
    await query.tap()
    await tap('Revert Accent')
    await expect(values).toHaveText('{}')
    await expect(app.getByRole('button', { name: 'Edit Accent, #2563eb' })).toExist()
  },
  { targets: ['web'] },
)

test(
  'live inspector keeps fields compact, icon buttons circular and selected tabs free of side stripes',
  async () => {
    const { app, tap, tab } = await workspace()

    await tab('Tweaks')
    await tap('Measure panel')
    await expect(app.getByTestId('panel-metrics')).toHaveText(
      'button 24/12px, input 24/12px, replay icons 2, tab 0px none, textarea 24/12px',
    )
  },
  { targets: ['web'] },
)

test(
  'step buttons keep focus and ignore repeat activation while pending or at a limit',
  async () => {
    const app = await open({ path: '/devtools-live?inputs=repeat', width: 580, height: 740 })
    const tap = (name: string) => app.getByRole('button', { name }).tap()
    const focus = app.getByTestId('focus')
    const overrides = app.getByTestId('overrides')

    await app.getByRole('tab', { name: 'Tweaks' }).tap()
    await tap('Hold next update')
    await tap('Increase Step')
    await tap('Read focus')
    await expect(focus).toHaveText('Increase Step')
    await tap('Activate focused button')
    await expect(overrides).toHaveText('{}')
    await tap('Accept update')
    await expect(overrides).toHaveText('{"step":3}')
    await tap('Increase Step')
    await tap('Activate focused button')
    await expect(overrides).toHaveText('{"step":5}')
    await tap('Read focus')
    await expect(focus).toHaveText('Increase Step')
    await tap('Activate focused button')
    await expect(overrides).toHaveText('{"step":5}')
  },
  { targets: ['web'] },
)

test(
  'the live slider adjusts the typed number and keeps it after a rejected change',
  async () => {
    const { app, tap, tab } = await workspace()
    const slider = app.getByRole('slider', { name: 'Adjust Step' })
    const step = app.getByRole('textbox', { name: 'Step' })
    const overrides = app.getByTestId('overrides')

    await tab('Tweaks')
    await step.fill('4')
    await slider.tap()
    await expect(overrides).toHaveText('{}')
    await tap('ArrowRight')
    await expect(overrides).toHaveText('{"step":5}')
    await step.fill('3')
    await tap('Hold next update')
    await slider.tap()
    await tap('ArrowLeft')
    await tap('Reject update')
    await expect(overrides).toHaveText('{"step":5}')
    await tap('Apply Step')
    await expect(overrides).toHaveText('{"step":3}')
  },
  { targets: ['web'] },
)

test(
  'a pending choice keeps focus and blocks further changes until the app replies',
  async () => {
    const { app, tap, tab } = await workspace()
    const size = app.getByRole('combobox', { name: 'Size' })
    const focus = app.getByTestId('focus')

    await tab('Tweaks')
    await tap('Hold next update')
    await size.tap()
    await app.getByRole('option', { name: 'auto' }).tap()
    await expect(app.getByText('Updating Size…')).toExist()
    await tap('Read focus')
    await expect(focus).toHaveText('Size')
    await tap('Enter')
    await expect(app.getByRole('option', { name: 'auto' })).toHaveCount(0)
    await tap('ArrowDown')
    await expect(app.getByRole('option', { name: 'auto' })).toHaveCount(0)
    await tap('Accept update')
    await expect(app.getByTestId('overrides')).toHaveText('{"size":"auto"}')
  },
  { targets: ['web'] },
)

test(
  'choice keyboard navigation cancels or commits a highlighted option',
  async () => {
    const { app, tap, tab } = await workspace()
    const size = app.getByRole('combobox', { name: 'Size' })
    const values = app.getByTestId('overrides')

    await tab('Tweaks')
    await size.tap()
    await expect(app.getByRole('option', { name: 'auto' })).toExist()
    await size.tap()
    await expect(app.getByRole('option', { name: 'auto' })).toHaveCount(0)
    await tap('ArrowDown, End, Escape')
    await app.clock.settle()
    await expect(values).toHaveText('{}')
    await expect(app.getByRole('option', { name: 'auto' })).toHaveCount(0)
    await tap('ArrowDown, End, Enter')
    await app.clock.settle()
    await expect(values).toHaveText('{"size":"auto"}')
    await expect(app.getByRole('option', { name: 'auto' })).toHaveCount(0)
    await tap('2, Enter')
    await expect(values).toHaveText('{"size":2}')
    await tap('Au, Enter')
    await expect(values).toHaveText('{"size":"auto"}')
    await expect(app.getByRole('option', { name: 'auto' })).toHaveCount(0)
  },
  { targets: ['web'] },
)

test(
  'keyboard users can dismiss the session menu or switch to its last entry',
  async () => {
    const { app, tap } = await workspace('/devtools-preview')
    const current = 'App session, Web One Sandbox'

    await tap(current)
    await tap(current)
    await tap('ArrowDown, End, Escape')
    await expect(app.getByRole('menu')).toHaveCount(0)
    await expect(app.getByTestId('focus')).toHaveText(current)
    await tap('ArrowDown, End, Enter')
    await expect(app.getByRole('button', { name: 'App session, iOS One Sandbox' })).toExist()
    await expect(app.getByRole('menu')).toHaveCount(0)
  },
  { targets: ['web'] },
)

test(
  'live filters clear by Escape or button without losing the tweak draft or inspected element',
  async () => {
    const { app, tap, tab } = await workspace()
    const field = (name: string) => app.getByRole('textbox', { name })
    const focus = app.getByTestId('focus')

    await tab('Tweaks')
    await field('Title').fill('Keep this')
    await field('Filter tweaks').fill('missing')
    await expect(field('Title')).toHaveCount(0)
    await tap('Clear filter')
    await tap('Home')
    await expect(focus).toHaveText('Filter tweaks')
    await tap('Apply Title')
    await expect(app.getByTestId('overrides')).toHaveText('{"title":"Keep this"}')
    await tab('Styles')
    await field('Filter CSS calls').fill('unknown')
    await tap('Pick element')
    await field('Filter CSS calls').tap()
    await tap('Escape')
    await expect(app.getByText('No CSS calls match your filter.')).toExist()
    await expect(app.getByRole('button', { name: 'Pick element' })).toExist()
    await tap('Escape')
    await expect(app.getByText('Header.tsx:2')).toExist()
    await tap('Pick element')
    await tap('Select badge in app')
    await field('Filter computed styles').fill('unknown')
    await tap('Clear filter')
    await tap('Home')
    await expect(focus).toHaveText('Filter computed styles')
    await expect(app.getByText('ScoreBadge')).toExist()
    await expect(app.getByText('inline-block')).toExist()
  },
  { targets: ['web'] },
)

test(
  'log search steps through matches, wraps and opens the chosen record from the keyboard',
  async () => {
    const { app, tap, tab } = await workspace()
    const search = app.getByRole('textbox', { name: 'Find in logs' })
    const focus = app.getByTestId('focus')

    await tab('Logs')
    await tap('Cmd+f')
    await search.fill('10:15')
    await tap('ArrowUp')
    await expect(app.getByText('3 of 3')).toExist()
    await tap('ArrowDown')
    await expect(app.getByText('1 of 3')).toExist()
    await tap('ArrowDown')
    await expect(app.getByText('2 of 3')).toExist()
    await expect(focus).toHaveText('Find in logs')
    await tap('Enter')
    await tap('Read focus')
    await expect(focus).toHaveText('10:15:01 warn: Slow refresh')
    await expect(app.getByRole('button', { name: 'Copy 1 row' })).toExist()
    await tap('Ctrl+f')
    await search.fill('missing')
    await tap('ArrowDown')
    await tap('Enter')
    await expect(app.getByText('0 matches')).toExist()
    await search.fill('failed')
    await tap('Enter')
    await tap('Read focus')
    await expect(focus).toHaveText('10:15:02 error: Request failed')
    await expect(app.getByText('Counter mounted')).toExist()
  },
  { targets: ['web'] },
)

test(
  'Styles copies the exact generated classes after a clipboard retry',
  async () => {
    const app = await open({ path: '/devtools-live?inputs=clipboard', width: 380, height: 640 })
    const button = (name: string) => app.getByRole('button', { name })
    const copy = button('Copy classes at Header.tsx:2')
    const failure = app.getByText('Could not copy classes')

    await app.getByRole('tab', { name: 'Styles' }).tap()
    await expect(copy).toHaveCount(0)
    await app.getByRole('textbox', { name: 'Filter CSS calls' }).fill('banner')
    await copy.tap()
    await expect(failure).toExist()
    await copy.tap()
    await expect(failure).toHaveCount(0)
    await expect(button('Copied classes at Header.tsx:2')).toExist()
    await expect(app.getByTestId('panel-metrics')).toHaveText(
      'banner d_flex items_center justify_space-between gap_3 px_4 py_2',
    )

    await button('Classes at Header.tsx:2').tap()
    await expect(copy).toHaveCount(0)
    await button('Classes at Header.tsx:2').tap()
    await expect(copy).toExist()
  },
  { targets: ['web'] },
)

test(
  'logs retain the selection after clipboard failure and retry the same row',
  async () => {
    const app = await open({ path: '/devtools-live?inputs=clipboard', width: 580, height: 740 })
    const copy = app.getByRole('button', { name: 'Copy 1 row' })
    const failure = app.getByText('Could not copy logs')

    await app.getByRole('tab', { name: 'Logs' }).tap()
    await app.getByRole('button', { name: '10:15:01 warn: Slow refresh' }).tap()
    await copy.tap()
    await expect(failure).toExist()
    await copy.tap()
    await expect(failure).toHaveCount(0)
    await expect(app.getByText('Copied')).toExist()
    await expect(app.getByTestId('panel-metrics')).toHaveText('10:15:01 WARN Slow refresh')
  },
  { targets: ['web'] },
)

test(
  'extending a fully evicted log selection starts at the new record',
  async () => {
    const app = await open({ path: '/devtools-live?inputs=clipboard', width: 580, height: 740 })
    const button = (name: string) => app.getByRole('button', { name })

    await app.getByRole('tab', { name: 'Logs' }).tap()
    await button('10:15:00 info: Counter mounted').tap()
    await expect(button('Copy 1 row')).toExist()
    await button('Rotate logs').tap()
    await expect(button('Copy 1 row')).toHaveCount(0)
    await button('Extend selection').tap()
    await expect(button('Copy 1 row')).toExist()
    await button('Copy 1 row').tap()
    await expect(app.getByText('Could not copy logs')).toExist()
    await button('Copy 1 row').tap()
    await expect(app.getByTestId('panel-metrics')).toHaveText('10:15:03 INFO Retry')
  },
  { targets: ['web'] },
)

test(
  'log copy feedback expires when selected rows leave the live buffer',
  async () => {
    const app = await open({ path: '/devtools-live?inputs=clipboard', width: 580, height: 740 })
    const button = (name: string) => app.getByRole('button', { name })
    const failure = app.getByText('Could not copy logs')

    await app.getByRole('tab', { name: 'Logs' }).tap()
    await button('10:15:00 info: Counter mounted').tap()
    await button('Ctrl+a').tap()
    await button('Copy 3 rows').tap()
    await expect(failure).toExist()
    await button('Rotate logs').tap()
    await expect(button('Copy 2 rows')).toExist()
    await expect(failure).toHaveCount(0)
    await button('Copy 2 rows').tap()
    await expect(app.getByText('Copied')).toExist()
    await button('Rotate logs').tap()
    await expect(button('Copy 1 row')).toExist()
    await expect(app.getByText('Copied')).toHaveCount(0)
    await button('Copy 1 row').tap()
    await expect(app.getByTestId('panel-metrics')).toHaveText('10:15:02 ERROR Request failed')
  },
  { targets: ['web'] },
)

test(
  'a late clipboard rejection leaves the newer log copy confirmation intact',
  async () => {
    const app = await open({ path: '/devtools-live?inputs=late-copy', width: 580, height: 740 })
    const button = (name: string) => app.getByRole('button', { name })

    await app.getByRole('tab', { name: 'Logs' }).tap()
    await button('10:15:01 warn: Slow refresh').tap()
    await button('Copy 1 row').tap()
    await button('10:15:02 error: Request failed').tap()
    await button('Copy 1 row').tap()
    await expect(app.getByText('Copied')).toExist()
    await button('Deny first copy').tap()
    await app.clock.settle()
    await expect(app.getByText('Copied')).toExist()
    await expect(app.getByTestId('panel-metrics')).toHaveText('10:15:02 ERROR Request failed')
  },
  { targets: ['web'] },
)

test(
  'input method keys leave the live tweak draft, log filter and element picker intact',
  async () => {
    const app = await open({ path: '/devtools-live?inputs=ime', width: 580, height: 740 })
    const button = (name: string) => app.getByRole('button', { name })
    const tab = (name: string) => app.getByRole('tab', { name }).tap()
    const field = (name: string) => app.getByRole('textbox', { name })

    await tab('Tweaks')
    await field('Title').fill('東京')
    await button('IME Enter').tap()
    await app.clock.settle()
    await expect(app.getByTestId('overrides')).toHaveText('{}')
    await button('IME Escape').tap()
    await button('Enter').tap()
    await expect(app.getByTestId('overrides')).toHaveText('{"title":"東京"}')
    await tab('Logs')
    await field('Find in logs').fill('slow')
    await button('IME Escape').tap()
    await expect(app.getByText('Request failed')).toHaveCount(0)
    await button('Escape').tap()
    await expect(app.getByText('Request failed')).toExist()
    await tab('Styles')
    await button('Pick element').tap()
    await field('Filter CSS calls').tap()
    await button('IME Escape').tap()
    await expect(button('Cancel pick')).toExist()
  },
  { targets: ['web'] },
)

test(
  'the log toolbar keeps room for search when a selection adds the copy button',
  async () => {
    const app = await open({ path: '/devtools-live?inputs=log-tools', width: 328, height: 890 })
    const tap = (name: string) => app.getByRole('button', { name }).tap()

    await app.getByRole('tab', { name: 'Logs' }).tap()
    await tap('10:15:01 warn: Slow refresh')
    await tap('Ctrl+a')
    await expect(app.getByRole('button', { name: 'Copy 3 rows' })).toExist()
    await tap('Measure panel')
    await expect(app.getByTestId('panel-metrics')).toHaveText('Fits')
    await tap('Clear logs')
    await expect(app.getByText('No log records yet.')).toExist()
  },
  { targets: ['web'] },
)

test(
  'log rows support keyboard movement, range extension and deselection',
  async () => {
    const app = await open({ path: '/devtools-live?inputs=log-keys', width: 580, height: 740 })
    const button = (name: string) => app.getByRole('button', { name })
    const focus = app.getByTestId('focus')
    const first = '10:15:00 info: Counter mounted'
    const last = '10:15:02 error: Request failed'

    async function tabStop(label: string) {
      await button('Measure panel').tap()
      await expect(app.getByTestId('panel-metrics')).toHaveText(label)
    }

    await app.getByRole('tab', { name: 'Logs' }).tap()
    await tabStop(last)
    await button(first).tap()
    await button('Ctrl+Shift+C').tap()
    await expect(app.getByText('Copied')).toHaveCount(0)
    await button('Ctrl+Shift+A').tap()
    await expect(button('Copy 1 row')).toExist()
    await button('Shift+Down').tap()
    await expect(button('Copy 2 rows')).toExist()
    await button('Shift+Down').tap()
    await expect(focus).toHaveText(last)
    await expect(button('Copy 3 rows')).toExist()
    await button('Shift+Up').tap()
    await expect(button('Copy 2 rows')).toExist()
    await button('Home').tap()
    await expect(focus).toHaveText(first)
    await tabStop(first)
    await expect(button('Copy 1 row')).toExist()
    await button('End').tap()
    await expect(focus).toHaveText(last)
    await button('ArrowDown').tap()
    await expect(focus).toHaveText(last)
    await button('Escape').tap()
    await expect(button('Copy 1 row')).toHaveCount(0)
    await expect(button(first)).toExist()

    await app.getByRole('textbox', { name: 'Find in logs' }).fill('ed')
    await tabStop(first)
    await button(first).tap()
    await button('Shift+Down').tap()
    await expect(focus).toHaveText(last)
    await expect(button('Copy 2 rows')).toExist()
    await button('Escape').tap()
    await expect(app.getByText('2 matches')).toExist()
    await tabStop(last)
    await expect(button('Copy 2 rows')).toHaveCount(0)
  },
  { targets: ['web'] },
)

test(
  'live action buttons keep keyboard focus while waiting for a reply',
  async () => {
    const { app, tap, tab } = await workspace()
    const focus = app.getByTestId('focus')

    await tab('Actions')
    await tap('Hold next update')
    await tap('Run Refresh')
    await tap('Read focus')
    await expect(focus).toHaveText('Run Refresh, Running')
    await tap('Accept update')
    await expect(app.getByText('Network offline')).toExist()

    await tap('Configure Save')
    await app.getByRole('textbox', { name: 'title' }).fill('Queued')
    await tap('Hold next update')
    await tap('Run Save')
    await tap('Read focus')
    await expect(focus).toHaveText('Running Save…')
    await tap('Escape')
    await tap('Read focus')
    await expect(focus).toHaveText('Configure Save, Running')
    await tap('Reject update')
    await expect(app.getByText('Update rejected.')).toExist()
  },
  { targets: ['web'] },
)

test(
  'color input leaves Enter to the input method until composition finishes',
  async () => {
    const app = await open({ path: '/devtools-live?inputs=color-ime', width: 580, height: 820 })
    const button = (name: string) => app.getByRole('button', { name })
    const values = app.getByTestId('overrides')

    await app.getByRole('tab', { name: 'Tweaks' }).tap()
    await app.getByRole('textbox', { name: 'Filter tweaks' }).fill('accent')
    await button('Edit Accent, #2563eb').tap()
    await app.getByRole('textbox', { name: 'Color value' }).fill('#123456')
    await expect(app.getByTestId('panel-metrics')).toHaveText('Composing')
    await expect(values).toHaveText('{}')
    await button('Close color picker').tap()
    await expect(values).toHaveText('{"accent":"#123456"}')
  },
  { targets: ['web'] },
)

test(
  'the color area and sliders commit consecutive edits without closing the picker',
  async () => {
    const app = await open({ path: '/devtools-live', width: 380, height: 500, appearance: 'dark' })
    const values = app.getByTestId('overrides')

    await app.getByRole('tab', { name: 'Tweaks' }).tap()
    await app.getByRole('textbox', { name: 'Filter tweaks' }).fill('accent')
    await app.getByRole('button', { name: 'Edit Accent, #2563eb' }).tap()

    const accent = async (): Promise<string> => JSON.parse(await values.text()).accent

    // Tap each track near the middle. The slider locator itself targets the thumb.
    await app.getByTestId('hue-channel').tap()

    const hue = await accent()

    expect(hue.length).toBe(7)
    expect(hue === '#2563eb').toBe(false)
    await app.getByTestId('opacity-channel').tap()

    const translucent = await accent()

    expect(translucent.slice(0, 7)).toBe(hue)
    expect(translucent.length).toBe(9)
    await app.getByRole('button', { name: 'Saturation and brightness' }).tap()

    const adjusted = await accent()

    expect(adjusted === translucent).toBe(false)
    expect(adjusted.slice(7)).toBe(translucent.slice(7))
    await expect(app.getByRole('button', { name: 'Edit Accent, ' + adjusted })).toExist()
  },
  { targets: ['web'] },
)

test(
  'live commands still show what clicking a failed action or draft will do',
  async () => {
    const app = await open({ path: '/devtools-live?inputs=action-icons', width: 388, height: 850 })
    const tap = (name: string) => app.getByRole('button', { name }).tap()

    await app.getByRole('tab', { name: 'Actions' }).tap()
    await tap('Run Refresh')
    await tap('Configure Save')
    await app.getByRole('textbox', { name: 'title' }).fill('Draft')
    await tap('Back to actions')
    await tap('Measure panel')
    await expect(app.getByTestId('panel-metrics')).toHaveText('play tweaks')
  },
  { targets: ['web'] },
)

test(
  'sample commands distinguish immediate actions from forms after success',
  async () => {
    const app = await open({
      path: '/devtools-preview?inputs=action-icons',
      width: 388,
      height: 800,
    })

    const tap = (name: string) => app.getByRole('button', { name }).tap()

    await app.getByRole('tab', { name: 'Actions' }).tap()
    await app.getByText('Navigate to route').tap()
    await tap('Run action')
    await tap('Back to actions')
    await app.getByText('Inspect app state').tap()
    await expect(
      app.getByRole('button', { name: 'Configure Navigate to route, Succeeded' }),
    ).toExist()

    await expect(app.getByRole('button', { name: 'Run Inspect app state, Succeeded' })).toExist()
    await tap('Measure panel')
    await expect(app.getByTestId('panel-metrics')).toHaveText('play tweaks')
  },
  { targets: ['web'] },
)

test(
  'tweak switches align with their reset buttons in narrow sample and live panels',
  async () => {
    for (const [panel, name] of [
      ['preview', 'Show layout guides'],
      ['live', 'Bold'],
    ]) {
      const app = await open({
        path: '/devtools-' + panel + '?inputs=switches',
        width: 328,
        height: 812,
      })

      await app.getByRole('tab', { name: 'Tweaks' }).tap()
      await app.getByRole('switch', { name }).tap()
      await app.getByRole('button', { name: 'Measure panel' }).tap()
      await expect(app.getByTestId('panel-metrics')).toHaveText('Aligned')
      await app.getByRole('button', { name: 'Revert ' + name }).tap()
    }
  },
  { targets: ['web'] },
)

test(
  'sample spacing and radius recover hidden invalid edits before saving',
  async () => {
    const { app, tap } = await workspace('/devtools-preview')
    const field = (name: string) => app.getByRole('textbox', { name })
    const status = app.getByTestId('editor-status')
    const focus = app.getByTestId('focus')

    await field('Card spacing').fill('')
    await field('Corner radius').fill('-4')
    await tap('Appearance')
    await field('Filter tweaks').fill('animations')
    await tap('Save in preview')
    await expect(status).toHaveText('2 unsaved changes')
    await expect(app.getByRole('alert')).toHaveText('Enter a number.')
    await tap('Read focus')
    await expect(focus).toHaveText('Card spacing')
    await field('Card spacing').fill('6.5')
    await tap('Save in preview')
    await expect(app.getByRole('alert')).toHaveText('Enter a number of at least 0.')
    await tap('Read focus')
    await expect(focus).toHaveText('Corner radius')
    await tap('Revert Corner radius')
    await expect(app.getByRole('alert')).toHaveCount(0)
    await expect(status).toHaveText('1 unsaved change')
    await tap('Save in preview')
    await expect(status).toHaveText('Saved in this preview')
  },
  { targets: ['web'] },
)

test(
  'live text tweaks return focus on Apply and Revert without waiting for a reply',
  async () => {
    const { app, tab, tap } = await workspace()
    const field = (name: string) => app.getByRole('textbox', { name })
    const focus = app.getByTestId('focus')

    await tab('Tweaks')
    await tap('Hold next update')
    await field('Title').fill('Edited')
    await tap('Apply Title')
    await tap('Read focus')
    await expect(focus).toHaveText('Title')
    await tap('Accept update')
    await expect(app.getByTestId('overrides')).toHaveText('{"title":"Edited"}')
    await tap('Read focus')
    await expect(focus).toHaveText('')
    await tap('Revert Title')
    await expect(app.getByTestId('overrides')).toHaveText('{}')
    await tap('Read focus')
    await expect(focus).toHaveText('Title')
  },
  { targets: ['web'] },
)

test(
  'discarding an unapplied tweak returns focus and leaves the next app request untouched',
  async () => {
    const { app, tab, tap } = await workspace()
    const field = (name: string) => app.getByRole('textbox', { name })
    const focus = app.getByTestId('focus')
    const values = app.getByTestId('overrides')

    await tab('Tweaks')
    await field('Step').fill('9')
    await tap('Apply Step')
    await expect(app.getByRole('alert')).toExist()
    await tap('Read focus')
    await expect(focus).toHaveText('Step')
    await tap('Hold next update')
    await tap('Discard Step draft')
    await tap('Read focus')
    await expect(focus).toHaveText('Step')
    await expect(app.getByRole('alert')).toHaveCount(0)
    await field('Title').fill('Unsent')
    await tap('Discard Title draft')
    await tap('Read focus')
    await expect(focus).toHaveText('Title')
    await expect(values).toHaveText('{}')
    await tap('Increase Step')
    await tap('Accept update')
    await expect(values).toHaveText('{"step":3}')
    await tap('Revert Step')
    await expect(values).toHaveText('{}')
    await tap('Read focus')
    await expect(focus).toHaveText('Step')
  },
  { targets: ['web'] },
)

test(
  'dismissing an action result returns focus to Results even when its row is filtered out',
  async () => {
    for (const [path, title] of [
      ['/devtools-live', 'Refresh'],
      ['/devtools-preview', 'Inspect app state'],
    ] as const) {
      const { app, tap, tab } = await workspace(path)

      await tab('Actions')
      await app.getByText(title).tap()
      await app.getByRole('textbox', { name: 'Filter actions' }).fill('missing')
      await tap('Dismiss')
      await tap('Read focus')
      await expect(app.getByTestId('focus')).toHaveText('Results')
      await tap('ArrowDown')
      await expect(app.getByRole('menuitem', { name: title })).toExist()
    }
  },
  { targets: ['web'] },
)

test(
  'multiline tweak drafts preserve line breaks and Shift+Enter leaves them pending',
  async () => {
    const app = await open({ path: '/devtools-live?inputs=ime', width: 380, height: 780 })
    const tap = (name: string) => app.getByRole('button', { name }).tap()
    const title = app.getByRole('textbox', { name: 'Title' })
    const text = 'First line\nSecond line'

    await app.getByRole('tab', { name: 'Tweaks' }).tap()
    await title.fill(text)
    await tap('Shift+Enter')
    await expect(app.getByTestId('overrides')).toHaveText('{}')
    await tap('Enter')
    await expect(app.getByTestId('overrides')).toHaveText(JSON.stringify({ title: text }))
    await tap('Revert Title')
    await expect(app.getByTestId('overrides')).toHaveText('{}')
  },
  { targets: ['web'] },
)
