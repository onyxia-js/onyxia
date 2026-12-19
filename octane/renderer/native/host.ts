import { createNativeCore, publishKeyboardEvent } from '@one/runtime/core/ios/native-core'
import { Personality } from '@one/runtime/web/coreContract'
import { nativeNavigation } from './navigation'
import { start } from './bridge'
import { createSession } from '../session'
import { createRouteManifest } from '@one/route-manifest'
import { nativeLoaderTransport } from 'one-router/nativeLoader'
import { setNativeApplicationContext } from 'one-router/nativeContext'
import { RouteContext } from './router'
import {
  defineUniversalComponent,
  universalPlan,
  universalValue,
  universalComponent,
  universalContext,
  useSyncExternalStore,
} from 'octane/universal/native'

export * from './router'
export { registerNativeStylesheet } from './styles'
export { Image, Icon } from './images'
export { ScrollView, ScrollRow, Draggable, VirtualList } from './interaction'
export { RadioList, CheckboxList, SegmentedControl, ProgressBar } from './choices'
export { Switch, CheckboxInput } from './controls'
export { TextInput, TextArea } from './input'

const page = universalPlan('one', {
  kind: 'host',
  type: 'box',
  bindings: [['revision', 0]],
  children: [{ kind: 'slot', slot: 1 }],
})

export async function launch(routes, options) {
  const android = PLATFORM === 'android'
  const navigation = await nativeNavigation(options)
  const clear = options.serverURL
    ? setNativeApplicationContext({ serverURL: options.serverURL })
    : () => {}

  const session = await createSession({
    manifest: createRouteManifest(Object.keys(routes), { platform: PLATFORM }),
    routes,
    href: navigation.href,
    host: navigation.host,
    transport: nativeLoaderTransport,
  }).catch((error) => {
    navigation.dispose()
    clear()
    throw error
  })

  const App = defineUniversalComponent('one', () => {
    const snapshot = useSyncExternalStore(session.subscribe, session.getSnapshot)
    const tree = snapshot.chain.reduceRight(
      (child, { module, key, data }) =>
        universalContext(
          RouteContext,
          { session, snapshot, data, child },
          universalComponent(
            'one',
            module.default,
            { params: snapshot.params, loaderData: data, children: child },
            key,
          ),
        ),
      snapshot.error
        ? 'Could not load this page.'
        : snapshot.status === 'not-found'
          ? 'Not found'
          : null,
    )

    return universalValue(page, [snapshot.revision, tree])
  })

  let root
  let disposed = false
  function dispose() {
    if (disposed) {
      return
    }

    disposed = true
    if (android) {
      globalThis.peachTick = () => {}
      globalThis.peachAndroidDispatchEvents = undefined
    }

    globalThis.peachDisposeDevRoot = undefined
    try {
      root?.dispose()
    } finally {
      navigation.dispose()
      session.dispose()
      clear()
    }
  }

  try {
    const core = createNativeCore(PLATFORM, android)
    const surface = core.createSurface({
      ...globalThis.peachDevice,
      personality: android ? Personality.android : Personality.ios,
    })

    root = start(core, surface, App, undefined, (revision) => session.committed(revision))
    globalThis.peachDisposeDevRoot = dispose
    if (android) {
      globalThis.peachTick = globalThis.peachAndroidDispatchEvents = () =>
        root.dispatch(core.drainEvents())
    } else {
      __peachCall('setFrameEventDispatch', root.dispatch, publishKeyboardEvent, root.flush)
    }

    navigation.connect(session)
    return dispose
  } catch (error) {
    dispose()
    throw error
  }
}

export { Overlay, Dialog, Sheet } from './overlay'
export { Video } from './video'
