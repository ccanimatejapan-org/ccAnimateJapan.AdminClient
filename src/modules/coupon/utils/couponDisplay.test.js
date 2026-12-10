import assert from 'node:assert/strict'
import test from 'node:test'
import {
  addDaysToDateString,
  formatCouponCondition,
  formatCouponDiscount,
  formatCouponExpiry,
  formatCouponSummary,
  formatCouponTypeOptionLabel,
  formatCouponUsedOrder,
  formatTaiwanDate,
  getCouponStatusLabel,
  getDefaultExpiryDate,
  getTaiwanDateString,
  isBeforeTaiwanToday,
  isValidDateString,
} from './couponDisplay.js'

// 與 AdminAPI CouponRulesTests.CouponDisplayTextTests 同一組案例（LINE 卡片與後台列表文字要一致）。
test('discount text matches the backend cases', () => {
  const cases = [
    [{ discountType: 1, value: 100 }, '折 NT$100'],
    [{ discountType: 1, value: 1500 }, '折 NT$1,500'],
    [{ discountType: 2, value: 5 }, '95 折'],
    [{ discountType: 2, value: 10 }, '9 折'],
    [{ discountType: 2, value: 15 }, '85 折'],
    [{ discountType: 2, value: 95 }, '0.5 折'],
    [{ discountType: 2, value: 5, maxDiscount: 200 }, '95 折，最多折 NT$200'],
    [{ discountType: 2, value: 5, maxDiscount: null }, '95 折'],
  ]
  for (const [couponType, expected] of cases) assert.equal(formatCouponDiscount(couponType), expected)
})

test('condition text: no threshold or 滿 NT$X 可用', () => {
  assert.equal(formatCouponCondition(0), '無門檻')
  assert.equal(formatCouponCondition(null), '無門檻')
  assert.equal(formatCouponCondition(1000), '滿 NT$1,000 可用')
})

test('summary used by the create-coupon preview', () => {
  assert.equal(formatCouponSummary({ discountType: 1, value: 100, minAmount: 1000 }), '滿 NT$1,000 折 NT$100')
  assert.equal(formatCouponSummary({ discountType: 1, value: 100, minAmount: 0 }), '無門檻折 NT$100')
  assert.equal(
    formatCouponSummary({ discountType: 2, value: 5, maxDiscount: 200, minAmount: null }),
    '無門檻 95 折，最多折 NT$200',
  )
  assert.equal(formatCouponSummary({ discountType: 2, value: 10, minAmount: 500 }), '滿 NT$500 9 折')
})

test('coupon type option label lists condition, discount and valid days', () => {
  assert.equal(
    formatCouponTypeOptionLabel({ name: '95 折券', discountType: 2, value: 5, maxDiscount: 200, minAmount: 0, validDays: 14 }),
    '95 折券（無門檻，95 折，最多折 NT$200，14 天）',
  )
  assert.equal(formatCouponTypeOptionLabel(null), '')
})

test('expiry shows the Taiwan date of the end-of-day instant', () => {
  // 2027/02/07 23:59:59 台灣時間 = 15:59:59 UTC
  assert.equal(formatCouponExpiry('2027-02-07T15:59:59Z'), '2027/02/07 前')
  assert.equal(formatCouponExpiry(null), '')
  assert.equal(formatTaiwanDate('1990-02-28'), '1990/02/28')
  assert.equal(formatTaiwanDate('not a date'), '')
})

test('Taiwan date ignores the computer time zone', () => {
  // 電腦在 UTC：UTC 12/08 17:00 時台灣已經是 12/09 01:00
  assert.equal(getTaiwanDateString(new Date('2026-12-08T17:00:00Z')), '2026-12-09')
  assert.equal(getTaiwanDateString(new Date('2026-12-08T15:59:59Z')), '2026-12-08')
  assert.equal(getTaiwanDateString('garbage'), '')
})

test('default expiry = Taiwan today + valid days', () => {
  // 12/09 10:00 台灣時間發、14 天 → 12/23（後端 CouponExpiry 同案例）
  assert.equal(getDefaultExpiryDate(14, new Date('2026-12-09T02:00:00Z')), '2026-12-23')
  // 台灣已是隔天凌晨時，用台灣日期算
  assert.equal(getDefaultExpiryDate(60, new Date('2026-12-08T17:00:00Z')), '2027-02-07')
})

test('date helpers', () => {
  assert.equal(addDaysToDateString('2026-12-31', 1), '2027-01-01')
  assert.equal(addDaysToDateString('2028-02-28', 1), '2028-02-29')
  assert.equal(addDaysToDateString('bad', 1), '')
  assert.equal(isValidDateString('2026-02-30'), false)
  assert.equal(isValidDateString('2026-2-3'), false)
  assert.equal(isValidDateString('2026-02-28'), true)

  const now = new Date('2026-12-08T17:00:00Z') // 台灣 12/09
  assert.equal(isBeforeTaiwanToday('2026-12-08', now), true)
  assert.equal(isBeforeTaiwanToday('2026-12-09', now), false)
})

test('coupon status labels', () => {
  assert.equal(getCouponStatusLabel('usable'), '可使用')
  assert.equal(getCouponStatusLabel('used'), '已使用')
  assert.equal(getCouponStatusLabel('expired'), '已過期')
  assert.equal(getCouponStatusLabel('other'), '')
})

test('used order label falls back to id, then to deleted order', () => {
  assert.equal(formatCouponUsedOrder({ usedOrderNo: 'CJ0001', usedOrderId: 5 }), '訂單 CJ0001')
  assert.equal(formatCouponUsedOrder({ usedOrderNo: null, usedOrderId: 5 }), '訂單 #5')
  assert.equal(formatCouponUsedOrder({ usedOrderNo: null, usedOrderId: null }), '訂單已刪除')
  assert.equal(formatCouponUsedOrder(), '訂單已刪除')
})
