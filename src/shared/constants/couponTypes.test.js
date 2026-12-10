import { test } from 'node:test'
import assert from 'node:assert/strict'

import {
  COUPON_NOTIFICATION_STATUS_OPTIONS,
  DISCOUNT_TYPE_OPTIONS,
  getCouponNotificationStatusLabel,
  getDiscountTypeLabel,
} from './couponTypes.js'
import { POINT_LEDGER_REASON_OPTIONS, getPointLedgerReasonLabel } from './pointLedger.js'

const valuesOf = (options) => options.map((option) => option.value)

test('values mirror AdminAPI STATUS_CODES groups 12–14', () => {
  assert.deepEqual(valuesOf(DISCOUNT_TYPE_OPTIONS), [1, 2])
  assert.deepEqual(valuesOf(POINT_LEDGER_REASON_OPTIONS), [1, 2, 3, 4])
  assert.deepEqual(valuesOf(COUPON_NOTIFICATION_STATUS_OPTIONS), [1, 2, 3, 4])
})

test('label helpers accept numbers or numeric strings and return empty for unknown values', () => {
  assert.equal(getDiscountTypeLabel(2), '百分比')
  assert.equal(getDiscountTypeLabel('1'), '固定金額')
  assert.equal(getPointLedgerReasonLabel(4), '兌換扣點')
  assert.equal(getCouponNotificationStatusLabel(4), '不發送')
  assert.equal(getDiscountTypeLabel(9), '')
  assert.equal(getPointLedgerReasonLabel(null), '')
})
