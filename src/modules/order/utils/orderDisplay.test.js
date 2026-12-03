import { test } from 'node:test'
import assert from 'node:assert/strict'

import {
  formatOrderNumber,
  getLineNotificationActionLabel,
  isArrivalLineNotificationStage,
  isValidStorePickupUrl,
} from './orderDisplay.js'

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

test('isArrivalLineNotificationStage is true only from 已聯絡顧客出貨事項 (6) onwards', () => {
  for (const orderStatus of [1, 2, 3, 4, 5, '5']) {
    assert.equal(isArrivalLineNotificationStage({ orderStatus }), false, `status ${orderStatus}`)
  }
  for (const orderStatus of [6, 7, '6']) {
    assert.equal(isArrivalLineNotificationStage({ orderStatus }), true, `status ${orderStatus}`)
  }
  assert.equal(isArrivalLineNotificationStage({}), false)
  assert.equal(isArrivalLineNotificationStage({ orderStatus: null }), false)
  assert.equal(isArrivalLineNotificationStage(null), false)
  assert.equal(isArrivalLineNotificationStage(undefined), false)
})

test('getLineNotificationActionLabel sends the order confirmation card before status 6', () => {
  for (const orderStatus of [1, 2, 3, 4, 5]) {
    const order = { id: 265, memberLineUserId: 'U1234567890abcdef', orderStatus }
    assert.equal(getLineNotificationActionLabel(order), '發送 LINE 通知', `status ${orderStatus}`)
  }
})

test('getLineNotificationActionLabel sends the arrival / shipping card from status 6', () => {
  for (const orderStatus of [6, 7]) {
    const order = { id: 265, memberLineUserId: 'U1234567890abcdef', orderStatus }
    assert.equal(getLineNotificationActionLabel(order), '發送 LINE 到貨／出貨通知', `status ${orderStatus}`)
    assert.equal(getLineNotificationActionLabel(order, 999), '發送 LINE 到貨／出貨通知')
  }
})

test('getLineNotificationActionLabel keeps the unbound and sending states ahead of the arrival stage', () => {
  assert.equal(
    getLineNotificationActionLabel({ id: 265, memberLineUserId: '', orderStatus: 6 }),
    '此訂單未綁定顧客 LINE 帳號',
  )
  assert.equal(
    getLineNotificationActionLabel({ id: 265, memberLineUserId: 'U1234567890abcdef', orderStatus: 6 }, 265),
    'LINE 通知發送中',
  )
})

test('isValidStorePickupUrl treats an empty value as valid so the link can be left blank or cleared', () => {
  assert.equal(isValidStorePickupUrl(''), true)
  assert.equal(isValidStorePickupUrl('   '), true)
  assert.equal(isValidStorePickupUrl(null), true)
  assert.equal(isValidStorePickupUrl(undefined), true)
})

test('isValidStorePickupUrl accepts http and https URLs', () => {
  assert.equal(isValidStorePickupUrl('https://myship.7-11.com.tw/general/detail/GM2411000000001'), true)
  assert.equal(isValidStorePickupUrl('http://myship.7-11.com.tw/general/detail/GM2411000000001'), true)
  assert.equal(isValidStorePickupUrl('  https://myship.7-11.com.tw/general/detail/GM1  '), true)
})

test('isValidStorePickupUrl rejects non-URLs and non-http protocols', () => {
  assert.equal(isValidStorePickupUrl('myship.7-11.com.tw/general/detail/GM1'), false)
  assert.equal(isValidStorePickupUrl('not a url'), false)
  assert.equal(isValidStorePickupUrl('javascript:alert(1)'), false)
  assert.equal(isValidStorePickupUrl('ftp://myship.7-11.com.tw/file'), false)
  assert.equal(isValidStorePickupUrl('mailto:shop@example.com'), false)
})
