import { test } from 'node:test'
import assert from 'node:assert/strict'

import {
  formatCodeOptionLabel,
  getEnabledCodes,
  getSelectableCodes,
  isDisabledCode,
} from './systemCodeOptions.js'

const types = [
  { id: 1, name: '一番賞', isDelete: false },
  { id: 2, name: '展覽', isDelete: true },
  { id: 3, name: '快閃店', isDelete: null },
]

test('isDisabledCode only treats isDelete === true as disabled', () => {
  assert.equal(isDisabledCode(types[0]), false)
  assert.equal(isDisabledCode(types[1]), true)
  assert.equal(isDisabledCode(types[2]), false)
  assert.equal(isDisabledCode(null), false)
})

test('getEnabledCodes drops disabled rows', () => {
  assert.deepEqual(getEnabledCodes(types).map((item) => item.id), [1, 3])
})

test('getSelectableCodes keeps the currently selected disabled row only', () => {
  assert.deepEqual(getSelectableCodes(types, null).map((item) => item.id), [1, 3])
  assert.deepEqual(getSelectableCodes(types, '').map((item) => item.id), [1, 3])
  assert.deepEqual(getSelectableCodes(types, 2).map((item) => item.id), [1, 2, 3])
  assert.deepEqual(getSelectableCodes(types, '2').map((item) => item.id), [1, 2, 3])
})

test('formatCodeOptionLabel marks disabled rows and falls back to #id', () => {
  assert.equal(formatCodeOptionLabel(types[0]), '一番賞')
  assert.equal(formatCodeOptionLabel(types[1]), '展覽（已停用）')
  assert.equal(formatCodeOptionLabel({ id: 9, name: '' }), '#9')
})
