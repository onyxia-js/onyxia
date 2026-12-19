import { mount } from './driver'
import {
  defineUniversalComponent,
  universalComponent,
  universalContext,
} from 'octane/universal/native'

import assert from 'node:assert/strict'
import { join } from 'node:path'
import config from './one.config'

const plugin = config.nativeCompiler.plugins[0]
const root = import.meta.dir

for (const platform of ['android', 'ios', 'web']) {
  const env = { platform, consumer: 'client', mode: 'production' }
  const host = plugin.resolve('@onyxia-js/octane/router', null, env)

  assert(host.path.endsWith('/' + (platform === 'web' ? 'router' : platform) + '.js'))
  if (platform !== 'web') {
    const entry = plugin.resolve(join(root, 'one-entry.tsx'), null, env)
    const code = await Bun.file(entry.path).text()

    assert.match(code, /index\.tsx/)
    assert.match(code, /next\.tsx/)
    assert.match(code, /edit\.tsx/)
    assert.match(code, /"scheme":"octaneshared"/)

    const api = await import(host.path)
    const { Slot, Link, RouteContext } = api
    const changes = [],
      urls = []

    const session = { navigate: (href) => urls.push(href) }
    const App = defineUniversalComponent('one', () =>
      universalContext(
        RouteContext,
        {
          session,
          child: universalComponent('one', Link, {
            href: '/next',
            className: 'action',
            children: 'Next',
          }),
        },
        universalComponent('one', Slot, {}),
      ),
    )

    const mounted = mount(
      {
        commit(batch) {
          changes.push(...batch)
        },
      },
      App,
    )

    assert.equal(changes.find((c) => c.op === 'text')?.value, 'Next')
    assert.equal(changes.find((c) => c.op === 'appearance')?.value.className, 'action')
    mounted.press(changes.find((c) => c.op === 'press').view)
    assert.deepEqual(urls, ['/next'])
    mounted.dispose()

    for (const name of [
      'Draggable',
      'VirtualList',
      'Video',
      'Image',
      'Icon',
      'Overlay',
      'Dialog',
      'Sheet',
      'ScrollView',
      'ScrollRow',
      'Switch',
      'CheckboxInput',
      'CheckboxList',
      'RadioList',
      'SegmentedControl',
      'ProgressBar',
      'TextInput',
      'TextArea',
      'launch',
      'Link',
      'Slot',
      'useRouter',
    ]) {
      assert.equal(typeof api[name], 'function', name)
    }
  }

  for (const page of ['index', 'edit', 'next', 'choices', 'motion', 'gallery', 'media']) {
    const path = join(root, 'app', page + '.tsx')
    const compiled = plugin.transform.run(
      { contents: await Bun.file(path).text(), loader: 'tsx' },
      path,
      env,
    )

    assert(compiled?.contents.includes('octane'))
    assert.equal(compiled.contents.includes('octane/universal/native'), platform !== 'web')
  }
}
