import assert from 'node:assert/strict'
import test from 'node:test'
import {
  readBooleanPreference,
  readJsonPreference,
  removePreference,
  writeBooleanPreference,
  writeJsonPreference,
} from './preferences.js'

const createMemoryStorage = () => {
  const values = new Map()
  return {
    getItem: (key) => (values.has(key) ? values.get(key) : null),
    setItem: (key, value) => values.set(key, String(value)),
    removeItem: (key) => values.delete(key),
  }
}

const throwingStorage = {
  getItem: () => {
    throw new Error('blocked')
  },
  setItem: () => {
    throw new Error('blocked')
  },
  removeItem: () => {
    throw new Error('blocked')
  },
}

test('readJsonPreference round-trips objects and falls back for missing or broken values', () => {
  const storage = createMemoryStorage()

  assert.deepEqual(readJsonPreference('cols', {}, storage), {})
  writeJsonPreference('cols', { info: true, price: false }, storage)
  assert.deepEqual(readJsonPreference('cols', {}, storage), { info: true, price: false })

  storage.setItem('cols', '{not json')
  assert.deepEqual(readJsonPreference('cols', { a: 1 }, storage), { a: 1 })

  storage.setItem('cols', 'null')
  assert.equal(readJsonPreference('cols', 'fallback', storage), 'fallback')

  removePreference('cols', storage)
  assert.equal(readJsonPreference('cols', null, storage), null)
})

test('json preferences fall back silently when storage is blocked or missing', () => {
  assert.deepEqual(readJsonPreference('k', { a: 1 }, throwingStorage), { a: 1 })
  assert.doesNotThrow(() => writeJsonPreference('k', { a: 1 }, throwingStorage))
  assert.doesNotThrow(() => removePreference('k', throwingStorage))
  assert.equal(readJsonPreference('k', null, null), null)
  assert.doesNotThrow(() => writeJsonPreference('k', {}, null))
})

test('readBooleanPreference returns the stored boolean or the fallback', () => {
  const storage = createMemoryStorage()

  assert.equal(readBooleanPreference('k', false, storage), false)
  assert.equal(readBooleanPreference('k', true, storage), true)

  writeBooleanPreference('k', true, storage)
  assert.equal(readBooleanPreference('k', false, storage), true)

  writeBooleanPreference('k', false, storage)
  assert.equal(readBooleanPreference('k', true, storage), false)
})

test('readBooleanPreference ignores unexpected stored values', () => {
  const storage = createMemoryStorage()
  storage.setItem('k', 'yes')

  assert.equal(readBooleanPreference('k', true, storage), true)
})

test('preferences fall back silently when storage is blocked or missing', () => {
  assert.equal(readBooleanPreference('k', true, throwingStorage), true)
  assert.doesNotThrow(() => writeBooleanPreference('k', true, throwingStorage))
  assert.equal(readBooleanPreference('k', false, null), false)
  assert.doesNotThrow(() => writeBooleanPreference('k', true, null))
})
