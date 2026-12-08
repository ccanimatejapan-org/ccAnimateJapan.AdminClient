import { test } from 'node:test'
import assert from 'node:assert/strict'

import {
  SYSTEM_CODE_NAME_MAX_LENGTH,
  countEnabledSystemCodes,
  filterSystemCodes,
  isLastEnabledLocked,
  isSystemCodeNameChanged,
  mapSystemCodeFromApi,
  validateSystemCodeName,
} from './systemCodeForm.js'

const items = [
  { id: 1, name: 'Figure', isEnabled: true },
  { id: 2, name: '壓克力立牌', isEnabled: true },
  { id: 3, name: '吊飾', isEnabled: false },
]

test('mapSystemCodeFromApi normalizes ids, flags and counts', () => {
  assert.deepEqual(mapSystemCodeFromApi({ id: '5', name: null, isEnabled: false, activityCount: '2' }), {
    id: 5,
    name: '',
    imageUrl: '',
    isEnabled: false,
    activityCount: 2,
    productCount: 0,
    wishPoolCount: 0,
    orderCount: 0,
    addressCount: 0,
    addressKind: null,
  })
  assert.equal(mapSystemCodeFromApi({ id: 1 }).isEnabled, true)

  const delivery = mapSystemCodeFromApi({ id: 2, name: '面交', addressKind: 2, orderCount: '7', addressCount: 1 })
  assert.equal(delivery.addressKind, 2)
  assert.equal(delivery.orderCount, 7)
  assert.equal(delivery.addressCount, 1)
})

test('validateSystemCodeName rejects blank and too-long names', () => {
  assert.equal(validateSystemCodeName('   ', items), '請輸入名稱。')
  assert.equal(validateSystemCodeName('a'.repeat(SYSTEM_CODE_NAME_MAX_LENGTH), items), '')
  assert.match(validateSystemCodeName('a'.repeat(SYSTEM_CODE_NAME_MAX_LENGTH + 1), items), /不可超過 100/)
  // 前後空白不算長度
  assert.equal(validateSystemCodeName(` ${'a'.repeat(SYSTEM_CODE_NAME_MAX_LENGTH)} `, items), '')
})

test('validateSystemCodeName blocks duplicates case-insensitively, including disabled rows', () => {
  assert.equal(validateSystemCodeName(' figure ', items), '「figure」已經存在。')
  assert.equal(validateSystemCodeName('吊飾', items), '「吊飾」是已停用的項目，請改用「重新啟用」。')
  assert.equal(validateSystemCodeName('徽章', items), '')
})

test('validateSystemCodeName lets a row keep or re-case its own name', () => {
  assert.equal(validateSystemCodeName('Figure', items, 1), '')
  assert.equal(validateSystemCodeName('FIGURE', items, 1), '')
  assert.equal(validateSystemCodeName('壓克力立牌', items, 1), '「壓克力立牌」已經存在。')
  assert.equal(validateSystemCodeName('figure', items, '2'), '「figure」已經存在。')
})

test('isSystemCodeNameChanged ignores surrounding whitespace', () => {
  assert.equal(isSystemCodeNameChanged(' Figure ', 'Figure'), false)
  assert.equal(isSystemCodeNameChanged('figure', 'Figure'), true)
})

test('filterSystemCodes filters by keyword and status', () => {
  assert.deepEqual(filterSystemCodes(items).map((item) => item.id), [1, 2, 3])
  assert.deepEqual(filterSystemCodes(items, { status: 'enabled' }).map((item) => item.id), [1, 2])
  assert.deepEqual(filterSystemCodes(items, { status: 'disabled' }).map((item) => item.id), [3])
  assert.deepEqual(filterSystemCodes(items, { keyword: ' FIG ' }).map((item) => item.id), [1])
  assert.deepEqual(filterSystemCodes(items, { keyword: '立牌', status: 'disabled' }), [])
})

test('countEnabledSystemCodes counts enabled rows', () => {
  assert.equal(countEnabledSystemCodes(items), 2)
  assert.equal(countEnabledSystemCodes(), 0)
})

test('isLastEnabledLocked only locks the last enabled row of keep-one kinds', () => {
  const keepOne = { keepOneEnabled: true }
  const one = [
    { id: 1, isEnabled: true },
    { id: 2, isEnabled: false },
  ]

  assert.equal(isLastEnabledLocked(keepOne, one[0], one), true)
  assert.equal(isLastEnabledLocked(keepOne, one[1], one), false)
  assert.equal(isLastEnabledLocked(keepOne, items[0], items), false)
  assert.equal(isLastEnabledLocked({}, one[0], one), false)
})
