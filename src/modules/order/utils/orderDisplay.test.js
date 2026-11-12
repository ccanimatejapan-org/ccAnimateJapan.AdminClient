import { test } from 'node:test'
import assert from 'node:assert/strict'

import { formatOrderNumber, getLineNotificationActionLabel } from './orderDisplay.js'

test('formatOrderNumber shows the customer-facing order number when the order has one', () => {
  assert.equal(formatOrderNumber({ id: 265, orderNo: 'CJ202610230003' }), 'CJ202610230003')
  assert.equal(formatOrderNumber({ id: 265, orderNo: '  CJ202610230003  ' }), 'CJ202610230003')
})

test('formatOrderNumber falls back to the internal id for orders without an order number', () => {
  assert.equal(formatOrderNumber({ id: 265, orderNo: null }), '#265')
  assert.equal(formatOrderNumber({ id: 265, orderNo: '' }), '#265')
  assert.equal(formatOrderNumber({ id: 265, orderNo: '   ' }), '#265')
  assert.equal(formatOrderNumber({ id: 265 }), '#265')
})

test('formatOrderNumber tolerates a missing order', () => {
  assert.equal(formatOrderNumber(null), '')
  assert.equal(formatOrderNumber(undefined), '')
  assert.equal(formatOrderNumber({}), '')
})

test('getLineNotificationActionLabel explains why orders without a LINE account cannot be notified', () => {
  assert.equal(getLineNotificationActionLabel({ id: 265, memberLineUserId: null }), '此訂單未綁定顧客 LINE 帳號')
  assert.equal(getLineNotificationActionLabel({ id: 265, memberLineUserId: '   ' }), '此訂單未綁定顧客 LINE 帳號')
  assert.equal(getLineNotificationActionLabel({ id: 265 }, 265), '此訂單未綁定顧客 LINE 帳號')
  assert.equal(getLineNotificationActionLabel(null), '此訂單未綁定顧客 LINE 帳號')
})

test('getLineNotificationActionLabel reflects the in-flight state of the current order only', () => {
  const order = { id: 265, memberLineUserId: 'U1234567890abcdef' }
  assert.equal(getLineNotificationActionLabel(order), '發送 LINE 通知')
  assert.equal(getLineNotificationActionLabel(order, null), '發送 LINE 通知')
  assert.equal(getLineNotificationActionLabel(order, 265), 'LINE 通知發送中')
  assert.equal(getLineNotificationActionLabel(order, 999), '發送 LINE 通知')
})
