import test from 'node:test'
import assert from 'node:assert/strict'
import { BIRTHDAY_MIN_DATE, validateCustomerBirthday } from './customerBirthday.js'

// 台灣 2026-12-09 01:00（UTC 還是 12/08）
const NOW = new Date('2026-12-08T17:00:00Z')

test('blank birthday clears the value', () => {
  assert.equal(validateCustomerBirthday('', NOW), '')
  assert.equal(validateCustomerBirthday('   ', NOW), '')
  assert.equal(validateCustomerBirthday(null, NOW), '')
})

test('rejects malformed dates', () => {
  assert.equal(validateCustomerBirthday('1990/02/28', NOW), '生日格式要是 yyyy-MM-dd')
  assert.equal(validateCustomerBirthday('1990-02-30', NOW), '生日格式要是 yyyy-MM-dd')
})

test('future check uses the Taiwan date, not UTC', () => {
  // 台灣已經是 12/09，所以 12/09 不算未來
  assert.equal(validateCustomerBirthday('2026-12-09', NOW), '')
  assert.equal(validateCustomerBirthday('2026-12-10', NOW), '生日不能是未來的日期')
})

test('rejects dates before 1900-01-01', () => {
  assert.equal(validateCustomerBirthday(BIRTHDAY_MIN_DATE, NOW), '')
  assert.equal(validateCustomerBirthday('1899-12-31', NOW), '生日不能早於 1900-01-01')
})
