import { expect, test } from 'bun:test'
import {
  matchesStoredLocation,
  storedFileId,
} from '../src/files/stored-location.ts'

const id = '00000000-0000-0000-0000-000000000001'
const path = `Documents/onyxia-files/${id}`
const current = `file:///current/${path}`

test('stored IDs allow app-container relocation while keeping the same file scope', () => {
  const relocated = { id, uri: `file:///old/${path}` }

  expect(storedFileId(relocated)).toBe(id)
  expect(matchesStoredLocation(relocated, current)).toBe(true)
  expect(matchesStoredLocation({ uri: current }, current)).toBe(true)
  expect(matchesStoredLocation({ uri: relocated.uri }, current)).toBe(true)
  expect(storedFileId({ ...relocated, id: 'another-id' })).toBeUndefined()
  expect(storedFileId({ id, uri: 'file:///old/../elsewhere' })).toBeUndefined()
})

test('relocation never crosses into another storage directory, scheme, or host', () => {
  const web = `opfs://one/documents/onyxia-files/${id}`

  for (const uri of [
    `file:///old/Cache/onyxia-files/${id}`,
    `file:///old/Documents/another-module/${id}`,
    `file://remote/old/${path}`,
    `https://local/old/${path}`,
    `file:///old/${path}?other=/${id}`,
    `file:///old/${path}#other/${id}`,
    web,
  ]) {
    expect(matchesStoredLocation({ id, uri }, current)).toBe(false)
    expect(matchesStoredLocation({ uri }, current)).toBe(false)
  }

  expect(matchesStoredLocation({ id, uri: web }, web)).toBe(true)
  expect(
    matchesStoredLocation({ id, uri: web.replace('documents', 'cache') }, web),
  ).toBe(false)
})
