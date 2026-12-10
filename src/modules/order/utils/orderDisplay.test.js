import { test } from 'node:test'
import assert from 'node:assert/strict'

import {
  formatOrderDiscount,
  formatOrderNumber,
  getActivityPointStatusLabel,
  getCancelCouponNotice,
  getLineNotificationActionLabel,
  getOrderDiscountLabel,
  hasOrderDiscount,
  isArrivalLineNotificationStage,
  isLineNotificationStatus,
  isValidStorePickupUrl,
} from './orderDisplay.js'
import { canDeleteOrder, isOrderCanceled } from './orderStatuses.js'

const couponOrder = (orderStatus, extra = {}) => ({
  id: 9,
  orderStatus,
  total: 2480,
  discountAmount: 124,
  shippingFee: 60,
  grandTotal: 2416,
  memberCouponId: 5521,
  couponName: '95 折券',
  ...extra,
})

test('discount helpers show the coupon name, or a returned label once the coupon has been unlinked', () => {
  assert.equal(hasOrderDiscount(couponOrder(3)), true)
  assert.equal(hasOrderDiscount({ discountAmount: 0 }), false)
  assert.equal(hasOrderDiscount({}), false)
  assert.equal(getOrderDiscountLabel(couponOrder(3)), '優惠券「95 折券」')
  assert.equal(getOrderDiscountLabel(couponOrder(8, { couponName: null, memberCouponId: null })), '優惠券（已退回）')
  assert.match(formatOrderDiscount(couponOrder(3)), /^−.*124$/)
})

test('getActivityPointStatusLabel maps the member-per-activity point state, and hides unknown or missing states', () => {
  assert.equal(getActivityPointStatusLabel({ activityPointStatus: 'issued' }), '本活動已發 1 點')
  assert.equal(getActivityPointStatusLabel({ activityPointStatus: 'revoked' }), '本活動的點數已收回')
  assert.match(getActivityPointStatusLabel({ activityPointStatus: 'revokedZero' }), /已用掉，沒有扣回/)
  assert.equal(getActivityPointStatusLabel({ activityPointStatus: null }), '')
  assert.equal(getActivityPointStatusLabel({ activityPointStatus: 'toString' }), '')
  assert.equal(getActivityPointStatusLabel({}), '')
  assert.equal(getActivityPointStatusLabel(null), '')
})

test('getCancelCouponNotice: cancelling from 1–3 returns the coupon and reminds about refunds by payment status', () => {
  const paid = getCancelCouponNotice(couponOrder(3), 8, 3)
  assert.equal(paid.returnsCoupon, true)
  assert.match(paid.text, /還沒到「預購已完成」，取消後「95 折券」會自動退回給顧客（已過期的到期日改成取消日＋20 天）。/)
  assert.match(paid.text, /顧客已付款，請記得手動退款 .*2,416。$/)

  const reported = getCancelCouponNotice(couponOrder(2), 8, 2)
  assert.match(reported.text, /顧客已回報匯款，核對入帳後請記得手動退款/)

  const unpaid = getCancelCouponNotice(couponOrder(1), 8, 1)
  assert.equal(unpaid.returnsCoupon, true)
  assert.doesNotMatch(unpaid.text, /退款/)

  // 同一次編輯把付款狀態改成「退款已完成」就不再提醒退款
  assert.doesNotMatch(getCancelCouponNotice(couponOrder(3), 8, 4).text, /退款/)
})

test('getCancelCouponNotice: cancelling from 4–7 keeps the coupon used', () => {
  for (const status of [4, 5, 6, 7]) {
    const notice = getCancelCouponNotice(couponOrder(status), '8', 3)
    assert.equal(notice.returnsCoupon, false)
    assert.equal(notice.text, '這張訂單已到「預購已完成」之後的階段，取消後「95 折券」不會退回。')
  }
})

test('getCancelCouponNotice is silent without a coupon, without cancelling, or for an already cancelled order', () => {
  assert.equal(getCancelCouponNotice(couponOrder(3, { memberCouponId: null }), 8, 3), null)
  assert.equal(getCancelCouponNotice(couponOrder(3), 3, 3), null)
  assert.equal(getCancelCouponNotice(couponOrder(8), 8, 3), null)
  assert.equal(getCancelCouponNotice(null, 8, 3), null)
})

test('only cancelled orders are terminal and deletable', () => {
  assert.equal(isOrderCanceled(8), true)
  assert.equal(isOrderCanceled('8'), true)
  assert.equal(isOrderCanceled(7), false)
  assert.equal(canDeleteOrder({ orderStatus: 8 }), true)
  for (const status of [1, 2, 3, 4, 5, 6, 7]) {
    assert.equal(canDeleteOrder({ orderStatus: status }), false)
  }
  assert.equal(canDeleteOrder(null), false)
})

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

test('isArrivalLineNotificationStage is true only for 已聯絡顧客出貨事項 (6)', () => {
  for (const orderStatus of [1, 2, 3, 4, 5, '5', 7, 8]) {
    assert.equal(isArrivalLineNotificationStage({ orderStatus }), false, `status ${orderStatus}`)
  }
  for (const orderStatus of [6, '6']) {
    assert.equal(isArrivalLineNotificationStage({ orderStatus }), true, `status ${orderStatus}`)
  }
  assert.equal(isArrivalLineNotificationStage({}), false)
  assert.equal(isArrivalLineNotificationStage({ orderStatus: null }), false)
  assert.equal(isArrivalLineNotificationStage(null), false)
  assert.equal(isArrivalLineNotificationStage(undefined), false)
})

test('isLineNotificationStatus allows only status 1, 2 and 6', () => {
  for (const orderStatus of [1, 2, 6, '1', '6']) {
    assert.equal(isLineNotificationStatus({ orderStatus }), true, `status ${orderStatus}`)
  }
  for (const orderStatus of [3, 4, 5, 7, 8, null]) {
    assert.equal(isLineNotificationStatus({ orderStatus }), false, `status ${orderStatus}`)
  }
  assert.equal(isLineNotificationStatus(null), false)
  assert.equal(isLineNotificationStatus({}), false)
})

test('getLineNotificationActionLabel sends the order confirmation card for status 1 and 2', () => {
  for (const orderStatus of [1, 2]) {
    const order = { id: 265, memberLineUserId: 'U1234567890abcdef', orderStatus }
    assert.equal(getLineNotificationActionLabel(order), '發送 LINE 通知', `status ${orderStatus}`)
  }
})

test('getLineNotificationActionLabel sends the arrival / shipping card for status 6', () => {
  const order = { id: 265, memberLineUserId: 'U1234567890abcdef', orderStatus: 6 }
  assert.equal(getLineNotificationActionLabel(order), '發送 LINE 到貨／出貨通知')
  assert.equal(getLineNotificationActionLabel(order, 999), '發送 LINE 到貨／出貨通知')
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
