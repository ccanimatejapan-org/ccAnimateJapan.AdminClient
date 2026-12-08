import { test } from 'node:test'
import assert from 'node:assert/strict'

import {
  BULK_SELECTION_STATUS_OPTIONS,
  MAX_BULK_ORDER_COUNT,
  canSendConfirmationEmail,
  canSendLineNotification,
  describeBulkEmailResult,
  describeBulkFailures,
  describeBulkLineResult,
  describeBulkStatusResult,
  getPageSelectionState,
  isBulkSelectionStatus,
  planBulkConfirmationEmail,
  planBulkLineNotification,
  planBulkStatusChange,
  pruneSelectedIds,
  setPageSelection,
  toggleSelectedId,
} from './orderSelection.js'

const orders = (...entries) => entries.map(([id, orderStatus]) => ({ id, orderStatus }))

test('bulk status options are 顧客已付款 through 訂單已完成 only (no cancel)', () => {
  assert.deepEqual(BULK_SELECTION_STATUS_OPTIONS.map((option) => option.value), [3, 4, 5, 6, 7])
  assert.equal(isBulkSelectionStatus(3), true)
  assert.equal(isBulkSelectionStatus('7'), true)
  assert.equal(isBulkSelectionStatus(2), false)
  assert.equal(isBulkSelectionStatus(8), false)
  assert.equal(MAX_BULK_ORDER_COUNT, 200)
})

test('toggleSelectedId adds and removes ids without mutating the input', () => {
  const selected = [1, 2]
  assert.deepEqual(toggleSelectedId(selected, 3), [1, 2, 3])
  assert.deepEqual(toggleSelectedId(selected, '2'), [1])
  assert.deepEqual(selected, [1, 2])
})

test('page selection state reports all / some / none for the current page', () => {
  const page = orders([1, 1], [2, 1], [3, 1])
  assert.deepEqual(getPageSelectionState(page, []), { checked: false, indeterminate: false })
  assert.deepEqual(getPageSelectionState(page, [2, 99]), { checked: false, indeterminate: true })
  assert.deepEqual(getPageSelectionState(page, [1, 2, 3]), { checked: true, indeterminate: false })
  assert.deepEqual(getPageSelectionState([], [1]), { checked: false, indeterminate: false })
})

test('setPageSelection selects or clears only the current page and keeps other pages', () => {
  const page = orders([1, 1], [2, 1])
  assert.deepEqual(setPageSelection([9, 2], page, true), [9, 2, 1])
  assert.deepEqual(setPageSelection([9, 1, 2], page, false), [9])
})

test('pruneSelectedIds keeps only orders still in the list', () => {
  assert.deepEqual(pruneSelectedIds([1, 2, 3], orders([3, 1], [1, 1])), [1, 3])
  assert.deepEqual(pruneSelectedIds([1], null), [])
})

test('bulk status plan skips canceled orders', () => {
  assert.deepEqual(planBulkStatusChange(orders([1, 3], [2, 8], [3, 5])), {
    orderIds: [1, 3],
    canceledCount: 1,
  })
})

test('confirmation email plan only keeps orders in status 1 or 2', () => {
  assert.equal(canSendConfirmationEmail({ orderStatus: 1 }), true)
  assert.equal(canSendConfirmationEmail({ orderStatus: '2' }), true)
  assert.equal(canSendConfirmationEmail({ orderStatus: 3 }), false)
  assert.deepEqual(planBulkConfirmationEmail(orders([1, 1], [2, 2], [3, 3], [4, 8])), {
    orderIds: [1, 2],
    skippedCount: 2,
  })
})

test('bulk status result message reports updated, unchanged and skipped counts', () => {
  assert.equal(
    describeBulkStatusResult({ label: '顧客已付款', requestedCount: 3, updatedCount: 3 }),
    '已將 3 筆訂單改為「顧客已付款」',
  )
  assert.equal(
    describeBulkStatusResult({ label: '訂單已完成', requestedCount: 4, updatedCount: 1, skippedCanceled: 2 }),
    '已將 1 筆訂單改為「訂單已完成」；3 筆原本就是這個狀態或已取消，未變動；2 筆已取消，已略過',
  )
})

test('bulk email result message reports sent, failed and skipped counts', () => {
  assert.equal(describeBulkEmailResult({ sentCount: 2 }), '已寄出 2 封確認信')
  assert.equal(
    describeBulkEmailResult({ sentCount: 1, failures: [{ orderId: 5 }], skippedCount: 3 }),
    '已寄出 1 封確認信；1 筆寄送失敗；3 筆狀態不是「顧客已下單 / 已寄送訂單確認信」，已略過',
  )
})

test('canSendLineNotification: only bound LINE accounts on status 1, 2 or 6', () => {
  for (const orderStatus of [1, 2, 6, '6']) {
    assert.equal(canSendLineNotification({ orderStatus, hasLineAccount: true }), true, `status ${orderStatus}`)
  }
  for (const orderStatus of [3, 4, 5, 7, 8]) {
    assert.equal(canSendLineNotification({ orderStatus, hasLineAccount: true }), false, `status ${orderStatus}`)
  }
  assert.equal(canSendLineNotification({ orderStatus: 2, hasLineAccount: false }), false)
  assert.equal(canSendLineNotification({ orderStatus: 2 }), false)
  assert.equal(canSendLineNotification(null), false)
})

test('planBulkLineNotification: splits sendable, arrival cards, no-LINE and status-skipped', () => {
  const plan = planBulkLineNotification([
    { id: '1', orderStatus: 1, hasLineAccount: true },
    { id: 2, orderStatus: 5, hasLineAccount: true },
    { id: 3, orderStatus: 6, hasLineAccount: true },
    { id: 4, orderStatus: 7, hasLineAccount: true },
    { id: 5, orderStatus: 2, hasLineAccount: false },
    { id: 6, orderStatus: 8, hasLineAccount: true },
    { id: 7, orderStatus: 3, hasLineAccount: false },
  ])
  assert.deepEqual(plan, { orderIds: [1, 3], arrivalCount: 1, noLineCount: 1, statusSkippedCount: 4 })
  assert.deepEqual(planBulkLineNotification(null), { orderIds: [], arrivalCount: 0, noLineCount: 0, statusSkippedCount: 0 })
})

test('describeBulkLineResult lists sent, failed and skipped counts', () => {
  assert.equal(describeBulkLineResult({ sentCount: 3 }), '已發送 3 則 LINE 通知')
  assert.equal(
    describeBulkLineResult({ sentCount: 1, failures: [{ orderId: 5 }], noLineCount: 2, statusSkippedCount: 1 }),
    '已發送 1 則 LINE 通知；1 筆發送失敗；2 筆未綁定 LINE，已略過；1 筆狀態不能發送 LINE，已略過',
  )
})

test('describeBulkFailures uses order labels and caps the list at 5', () => {
  assert.equal(describeBulkFailures([], new Map(), '寄送'), '')
  const labels = new Map([[1, 'CJ001']])
  assert.equal(
    describeBulkFailures([{ orderId: 1, message: '連結未設定' }, { orderId: 2, message: '逾時' }], labels, 'LINE 發送'),
    'LINE 發送失敗：CJ001（連結未設定）、#2（逾時）',
  )
  const many = Array.from({ length: 7 }, (_, index) => ({ orderId: index + 10, message: 'x' }))
  const text = describeBulkFailures(many, new Map(), '寄送')
  assert.match(text, /^寄送失敗：#10（x）、#11（x）、#12（x）、#13（x）、#14（x） 等 7 筆$/)
})
