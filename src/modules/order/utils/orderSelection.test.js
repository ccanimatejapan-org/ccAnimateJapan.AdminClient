import { test } from 'node:test'
import assert from 'node:assert/strict'

import {
  BULK_SELECTION_STATUS_OPTIONS,
  MAX_BULK_ORDER_COUNT,
  canSendConfirmationEmail,
  describeBulkEmailResult,
  describeBulkStatusResult,
  getPageSelectionState,
  isBulkSelectionStatus,
  planBulkConfirmationEmail,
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
