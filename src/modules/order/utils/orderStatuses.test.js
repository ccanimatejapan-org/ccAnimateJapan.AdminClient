import { test } from 'node:test'
import assert from 'node:assert/strict'

import {
  ORDER_RECONCILE_FILTER,
  ORDER_STATUS_OPTIONS,
  ORDER_STATUS_TONES,
  buildOrderStatusFilterOptions,
  getOrderProgress,
  getOrderStatusTone,
  isOrderItemsLocked,
  isPendingReconciliation,
  matchesOrderStatusFilter,
} from './orderStatuses.js'

test('order progress has 7 steps from 顧客已下單 to 訂單已完成', () => {
  assert.deepEqual(getOrderProgress(1), { total: 7, current: 1, isCanceled: false })
  assert.deepEqual(getOrderProgress('4'), { total: 7, current: 4, isCanceled: false })
  assert.deepEqual(getOrderProgress(7), { total: 7, current: 7, isCanceled: false })
})

test('canceled and unknown statuses are not a progress step', () => {
  assert.deepEqual(getOrderProgress(8), { total: 7, current: 0, isCanceled: true })
  assert.deepEqual(getOrderProgress(null), { total: 7, current: 0, isCanceled: false })
  assert.deepEqual(getOrderProgress(99), { total: 7, current: 0, isCanceled: false })
})

test('status filter options list 全部 plus the statuses present, in status order, with counts', () => {
  const orders = [{ orderStatus: 3 }, { orderStatus: 1 }, { orderStatus: '3' }, { orderStatus: 8 }]
  const options = buildOrderStatusFilterOptions(orders)

  assert.deepEqual(
    options.map(({ value, count }) => [value, count]),
    [['', 4], [1, 1], [3, 2], [8, 1]],
  )
  assert.equal(options[1].tone, ORDER_STATUS_TONES.TODO)
  assert.equal(options[3].label, '訂單已取消')
})

test('a selected status with no orders stays in the filter so it can be cleared', () => {
  const options = buildOrderStatusFilterOptions([{ orderStatus: 1 }], '5')
  assert.deepEqual(
    options.map(({ value, count }) => [value, count]),
    [['', 1], [1, 1], [5, 0]],
  )
})

test('status filter options handle an empty order list', () => {
  assert.deepEqual(
    buildOrderStatusFilterOptions([]).map(({ value, count }) => [value, count]),
    [['', 0]],
  )
  assert.deepEqual(
    buildOrderStatusFilterOptions(null).map(({ value, count }) => [value, count]),
    [['', 0]],
  )
})

test('待對帳 = order status 2 with payment status 2 (customer reported the bank digits)', () => {
  assert.equal(isPendingReconciliation({ orderStatus: 2, paymentStatus: 2 }), true)
  assert.equal(isPendingReconciliation({ orderStatus: '2', paymentStatus: '2' }), true)
  assert.equal(isPendingReconciliation({ orderStatus: 2, paymentStatus: 1 }), false)
  assert.equal(isPendingReconciliation({ orderStatus: 3, paymentStatus: 2 }), false)
  assert.equal(isPendingReconciliation({ orderStatus: 1, paymentStatus: 2 }), false)
  assert.equal(isPendingReconciliation(null), false)
})

test('the 待對帳 chip follows 全部 and only appears when some order matches or it is selected', () => {
  const orders = [
    { orderStatus: 2, paymentStatus: 2 },
    { orderStatus: 2, paymentStatus: 1 },
    { orderStatus: 3, paymentStatus: 3 },
  ]
  const options = buildOrderStatusFilterOptions(orders)

  assert.deepEqual(
    options.map(({ value, count }) => [value, count]),
    [['', 3], [ORDER_RECONCILE_FILTER, 1], [2, 2], [3, 1]],
  )
  assert.equal(options[1].label, '待對帳')
  assert.equal(options[1].tone, ORDER_STATUS_TONES.TODO)

  assert.deepEqual(
    buildOrderStatusFilterOptions([{ orderStatus: 2, paymentStatus: 1 }]).map(({ value }) => value),
    ['', 2],
  )
  // 已選取但目前沒有待對帳訂單（例如剛對完帳）：保留膠囊，才取消得掉
  assert.deepEqual(
    buildOrderStatusFilterOptions([{ orderStatus: 3, paymentStatus: 3 }], ORDER_RECONCILE_FILTER)
      .map(({ value, count }) => [value, count]),
    [['', 1], [ORDER_RECONCILE_FILTER, 0], [3, 1]],
  )
})

test('matchesOrderStatusFilter handles 全部, 待對帳 and plain status codes', () => {
  const reported = { orderStatus: 2, paymentStatus: 2 }
  const unpaid = { orderStatus: 2, paymentStatus: 1 }

  assert.equal(matchesOrderStatusFilter(unpaid, ''), true)
  assert.equal(matchesOrderStatusFilter(unpaid, null), true)
  assert.equal(matchesOrderStatusFilter(reported, ORDER_RECONCILE_FILTER), true)
  assert.equal(matchesOrderStatusFilter(unpaid, ORDER_RECONCILE_FILTER), false)
  assert.equal(matchesOrderStatusFilter(unpaid, 2), true)
  assert.equal(matchesOrderStatusFilter(unpaid, '2'), true)
  assert.equal(matchesOrderStatusFilter(unpaid, 3), false)
})

test('every order status has a color group', () => {
  for (const option of ORDER_STATUS_OPTIONS) {
    assert.notEqual(getOrderStatusTone(option.value), ORDER_STATUS_TONES.UNKNOWN, `status ${option.value}`)
  }
})

test('order status color groups follow the workflow', () => {
  assert.equal(getOrderStatusTone(1), ORDER_STATUS_TONES.TODO)
  assert.equal(getOrderStatusTone(2), ORDER_STATUS_TONES.WAITING)
  assert.equal(getOrderStatusTone(3), ORDER_STATUS_TONES.PAID)
  for (const status of [4, 5, 6]) {
    assert.equal(getOrderStatusTone(status), ORDER_STATUS_TONES.FULFILLING, `status ${status}`)
  }
  assert.equal(getOrderStatusTone(7), ORDER_STATUS_TONES.DONE)
  assert.equal(getOrderStatusTone(8), ORDER_STATUS_TONES.CANCELED)
})

test('getOrderStatusTone accepts numeric strings and falls back for unknown values', () => {
  assert.equal(getOrderStatusTone('3'), ORDER_STATUS_TONES.PAID)
  assert.equal(getOrderStatusTone(99), ORDER_STATUS_TONES.UNKNOWN)
  assert.equal(getOrderStatusTone(null), ORDER_STATUS_TONES.UNKNOWN)
  assert.equal(getOrderStatusTone(''), ORDER_STATUS_TONES.UNKNOWN)
})

test('order items stay editable before the order reaches 預購已完成 (status 1-3)', () => {
  assert.equal(isOrderItemsLocked(1), false)
  assert.equal(isOrderItemsLocked(2), false)
  assert.equal(isOrderItemsLocked(3), false)
})

test('order items are locked from 預購已完成 onwards (status 4-8, including canceled)', () => {
  for (const status of [4, 5, 6, 7, 8]) {
    assert.equal(isOrderItemsLocked(status), true, `status ${status}`)
  }
})

test('isOrderItemsLocked accepts numeric strings and treats unknown values as editable', () => {
  assert.equal(isOrderItemsLocked('4'), true)
  assert.equal(isOrderItemsLocked('3'), false)
  assert.equal(isOrderItemsLocked(undefined), false)
  assert.equal(isOrderItemsLocked(null), false)
  assert.equal(isOrderItemsLocked(''), false)
})
