import assert from 'node:assert/strict'
import test from 'node:test'
import {
  REDEMPTION_POINT_LIMITS,
  buildRedemptionRulePayload,
  buildRuleCreatedMessage,
  buildRuleToggleMessage,
  createEmptyRedemptionRuleForm,
  findActiveRuleForCouponType,
  formatRedemptionPreview,
  getActiveRuleWarning,
  validateRedemptionRuleForm,
} from './redemptionRuleForm.js'

const fixedType = { id: 7, name: '集點 150 元券', discountType: 1, value: 150, maxDiscount: null, minAmount: 800, validDays: 30 }
const percentType = { id: 8, name: '點數 95 折券', discountType: 2, value: 5, maxDiscount: 200, minAmount: 0, validDays: 14 }

test('empty form defaults to list right away', () => {
  assert.deepEqual(createEmptyRedemptionRuleForm(), { points: '', couponTypeId: null, isActive: true })
})

test('validateRedemptionRuleForm: points 1–999 like the backend, then coupon type', () => {
  const pointsError = '需要點數要在 1–999 之間'
  for (const points of ['', '0', '-1', '1000', '1.5', 'abc', null]) {
    assert.equal(validateRedemptionRuleForm({ points, couponTypeId: 7 }), pointsError, `points=${points}`)
  }
  assert.equal(validateRedemptionRuleForm({ points: '1', couponTypeId: 7 }), '')
  assert.equal(validateRedemptionRuleForm({ points: '999', couponTypeId: 7 }), '')
  assert.equal(validateRedemptionRuleForm({ points: 10, couponTypeId: 7 }), '')
  assert.equal(validateRedemptionRuleForm({ points: '5', couponTypeId: null }), '請選擇券種')
  // 兩個都錯時先回點數（和後端 PointRules.ValidateRedemptionRule 同順序）
  assert.equal(validateRedemptionRuleForm({ points: '', couponTypeId: null }), pointsError)
  assert.equal(REDEMPTION_POINT_LIMITS.MAX, 999)
})

test('buildRedemptionRulePayload sends integers and the listing choice', () => {
  assert.deepEqual(buildRedemptionRulePayload({ points: ' 8 ', couponTypeId: '7', isActive: false }), {
    points: 8,
    couponTypeId: 7,
    isActive: false,
  })
})

test('formatRedemptionPreview matches screen A6-1', () => {
  assert.equal(
    formatRedemptionPreview('8', fixedType),
    '8 點 換「集點 150 元券」（滿 NT$800 折 NT$150，兌換後 30 天內有效）',
  )
  assert.equal(
    formatRedemptionPreview(10, percentType),
    '10 點 換「點數 95 折券」（無門檻 95 折，最多折 NT$200，兌換後 14 天內有效）',
  )
  assert.equal(formatRedemptionPreview('', fixedType), '')
  assert.equal(formatRedemptionPreview('1000', fixedType), '')
  assert.equal(formatRedemptionPreview('8', null), '')
})

test('findActiveRuleForCouponType only returns a listed rule of the same coupon type', () => {
  const rules = [
    { id: 1, couponTypeId: 7, points: 3, isActive: false },
    { id: 2, couponTypeId: 8, points: 10, isActive: true },
    { id: 3, couponTypeId: 7, points: 5, isActive: true },
  ]
  assert.equal(findActiveRuleForCouponType(rules, 7)?.id, 3)
  assert.equal(findActiveRuleForCouponType(rules, 9), null)
  assert.equal(findActiveRuleForCouponType([{ id: 1, couponTypeId: 7, isActive: false }], 7), null)
  assert.equal(findActiveRuleForCouponType(null, 7), null)
})

test('getActiveRuleWarning depends on whether the new rule lists right away', () => {
  const rule = { couponTypeName: '點數 100 元券', points: 5 }
  assert.equal(getActiveRuleWarning(null, true), '')
  assert.match(getActiveRuleWarning(rule, true), /^「點數 100 元券」已有上架中的兌換規則（5 點），.*先把舊的下架/)
  assert.match(getActiveRuleWarning(rule, false), /先建立但不上架/)
})

test('status messages after create and toggle', () => {
  const rule = { points: 5, couponTypeName: '點數 100 元券', isActive: true }
  assert.equal(buildRuleCreatedMessage(rule), '已新增兌換規則：5 點換「點數 100 元券」（已上架）。')
  assert.equal(buildRuleCreatedMessage({ ...rule, isActive: false }), '已新增兌換規則：5 點換「點數 100 元券」（先不上架）。')
  assert.equal(buildRuleToggleMessage(rule, true), '已上架：5 點換「點數 100 元券」。')
  assert.match(buildRuleToggleMessage(rule, false), /^已下架：5 點換「點數 100 元券」，顧客不能再換/)
})
