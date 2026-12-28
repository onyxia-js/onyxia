import { expect, test } from 'bun:test'
import { createElement, Suspense } from 'react'
import { act, create } from 'react-test-renderer'
import { createAssetCache, useAssetLoads, waitForAssets } from '../src/suspense/asset-loads.js'

test('a group shares its promise and reports failure while another asset is pending', async () => {
  const slow = Promise.withResolvers<void>()
  const broken = Promise.withResolvers<void>()
  const group = waitForAssets([slow.promise, broken.promise])

  expect(waitForAssets([slow.promise, broken.promise])).toBe(group)
  broken.reject(new Error('Image unavailable'))
  await expect(group).rejects.toThrow('Image unavailable')

  const retry = Promise.resolve()
  const retriedGroup = waitForAssets([slow.promise, retry])

  expect(retriedGroup).not.toBe(group)
  slow.resolve()
  await expect(retriedGroup).resolves.toBeUndefined()
})

test('a pending asset suspends until it loads and a cached failure can be reset', async () => {
  const pending = Promise.withResolvers<void>()
  const cache = createAssetCache(() => pending.promise)
  const failure = new Error('Unavailable')
  const broken = createAssetCache(async () => {
    throw failure
  })

  const failed = broken.load('failed')

  await expect(failed).rejects.toBe(failure)

  const load = cache.load('asset')
  function Content({ fail }: { fail: boolean }) {
    useAssetLoads(
      () => true,
      () => (fail ? [load, failed] : [load]),
    )

    return 'loaded'
  }

  const view = (fail: boolean) =>
    createElement(Suspense, { fallback: 'waiting' }, createElement(Content, { fail }))

  let root!: ReturnType<typeof create>

  const realm = globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean }
  const previous = realm.IS_REACT_ACT_ENVIRONMENT

  realm.IS_REACT_ACT_ENVIRONMENT = true
  try {
    await act(async () => {
      root = create(view(false))
    })

    expect(root.toJSON()).toBe('waiting')
    pending.resolve()
    await act(async () => {
      await load
    })

    expect(root.toJSON()).toBe('loaded')
    await expect(Promise.resolve(act(async () => root.update(view(true))))).rejects.toThrow(
      'Unavailable',
    )

    broken.resetError('failed')
    expect(broken.load('failed')).not.toBe(failed)
  } finally {
    await act(async () => root?.unmount())
    realm.IS_REACT_ACT_ENVIRONMENT = previous
  }
})
