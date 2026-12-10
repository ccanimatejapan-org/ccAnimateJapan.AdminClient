import test from 'node:test'
import assert from 'node:assert/strict'
import {
  POINT_ADJUST_DIRECTION,
  buildPointAdjustPayload,
  formatPointDelta,
  getAdjustedBalance,
  getPointLedgerDetail,
  getPointLedgerTitle,
  parsePointAmount,
  validatePointAdjust,
} from './customerPoints.js'

const { ADD, DEDUCT } = POINT_ADJUST_DIRECTION
const valid = { balance: 7, direction: ADD, amount: '2', note: '活動延期補償' }

test('parsePointAmount only accepts whole numbers', () => {
  assert.equal(parsePointAmount('2'), 2)
  assert.equal(parsePointAmount(' 15 '), 15)
  assert.equal(parsePointAmount(''), null)
  assert.equal(parsePointAmount('1.5'), null)
  assert.equal(parsePointAmount('-3'), null)
  assert.equal(parsePointAmount('abc'), null)
})

test('validatePointAdjust mirrors the backend messages', () => {
  assert.equal(validatePointAdjust(valid), '')
  assert.equal(validatePointAdjust({ ...valid, amount: '' }), '請輸入要加或扣幾點')
  assert.equal(validatePointAdjust({ ...valid, amount: '0' }), '請輸入要加或扣幾點')
  assert.equal(validatePointAdjust({ ...valid, amount: '99' }), '')
  assert.equal(validatePointAdjust({ ...valid, amount: '100' }), '一次最多加或扣 99 點')
  assert.equal(validatePointAdjust({ ...valid, note: '   ' }), '請輸入調整原因')
  assert.equal(validatePointAdjust({ ...valid, note: '字'.repeat(200) }), '')
  assert.equal(validatePointAdjust({ ...valid, note: '字'.repeat(201) }), '調整原因最多 200 字')
})

test('deducting cannot go below zero', () => {
  assert.equal(validatePointAdjust({ ...valid, direction: DEDUCT, amount: '7' }), '')
  assert.equal(validatePointAdjust({ ...valid, direction: DEDUCT, amount: '8' }), '點數不足，最多可扣 7 點')
  assert.equal(validatePointAdjust({ ...valid, balance: 0, direction: DEDUCT, amount: '1' }), '點數不足，最多可扣 0 點')
  // 加點不受餘額影響
  assert.equal(validatePointAdjust({ ...valid, balance: 0, amount: '99' }), '')
})

test('getAdjustedBalance follows the input live', () => {
  assert.equal(getAdjustedBalance(7, ADD, '2'), 9)
  assert.equal(getAdjustedBalance(7, DEDUCT, '2'), 5)
  assert.equal(getAdjustedBalance(7, DEDUCT, '9'), -2)
  assert.equal(getAdjustedBalance(7, ADD, ''), null)
  assert.equal(getAdjustedBalance(7, ADD, '0'), null)
})

test('buildPointAdjustPayload sends deductions as negative numbers', () => {
  assert.deepEqual(buildPointAdjustPayload({ direction: DEDUCT, amount: '3', note: ' 更正 ' }), { delta: -3, note: '更正' })
  assert.deepEqual(buildPointAdjustPayload({ direction: ADD, amount: '2', note: '補償' }), { delta: 2, note: '補償' })
})

test('formatPointDelta', () => {
  assert.equal(formatPointDelta(1), '+1')
  assert.equal(formatPointDelta(-5), '−5')
  assert.equal(formatPointDelta(0), '0')
})

test('ledger rows describe each reason', () => {
  assert.equal(getPointLedgerTitle({ reason: 1 }), '活動發點')
  assert.equal(
    getPointLedgerDetail({ reason: 1, activityName: '鬼滅之刃 一番賞', createdAdminName: 'Emma' }),
    '鬼滅之刃 一番賞（Emma 發放）',
  )
  assert.equal(
    getPointLedgerDetail({ reason: 2, delta: -1, activityName: '咒術迴戰 預購', orderNo: 'CC20261115P3D9LA' }),
    '咒術迴戰 預購（訂單 CC20261115P3D9LA）',
  )
  assert.equal(
    getPointLedgerDetail({ reason: 2, delta: 0, activityName: null, orderId: null }),
    '活動已刪除（訂單已刪除）．點數已用掉，沒有扣回',
  )
  assert.equal(getPointLedgerDetail({ reason: 3, note: '活動延期補償', createdAdminName: 'Emma' }), '活動延期補償（Emma）')
  assert.equal(
    getPointLedgerDetail({ reason: 4, couponTypeName: '點數 100 元券', memberCouponId: 5480 }),
    '點數 100 元券．券 #5480',
  )
})
