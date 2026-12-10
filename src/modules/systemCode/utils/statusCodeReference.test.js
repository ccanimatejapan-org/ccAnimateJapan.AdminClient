import { test } from 'node:test'
import assert from 'node:assert/strict'

import { STATUS_CODE_GROUPS, filterStatusCodeGroups } from './statusCodeReference.js'

test('lists the 14 status groups from STATUS_CODES.md in order', () => {
  assert.deepEqual(
    STATUS_CODE_GROUPS.map((group) => group.field),
    [
      'activities.status',
      'activities.groupBuyStatus',
      'activities.shippingMode',
      'activities.shippingShareRule',
      'orders.orderStatus',
      'orders.paymentStatus',
      'orderProducts.orderProductStatus',
      'orders.shippingPaymentStatus',
      'deliveryTypes.addressKind',
      'activityPurgeStates.purgeStatus',
      'wishPools.groupBuyDecision',
      'couponTypes.discountType',
      'memberPointLedger.reason',
      'memberCouponNotifications.status',
    ],
  )
})

test('every group has labelled rows and a default that is null (no DB default) or one of its values', () => {
  STATUS_CODE_GROUPS.forEach((group) => {
    assert.ok(group.rows.length > 0, group.key)
    group.rows.forEach((row) => assert.ok(row.label, `${group.key}:${row.value}`))
    assert.ok(
      group.defaultValue === null || group.rows.some((row) => row.value === group.defaultValue),
      `${group.key} default ${group.defaultValue}`,
    )
  })
})

test('values mirror the backend registry', () => {
  const valuesOf = (key) => STATUS_CODE_GROUPS.find((group) => group.key === key).rows.map((row) => row.value)

  assert.deepEqual(valuesOf('activity-status'), [0, 1, 2])
  assert.deepEqual(valuesOf('group-buy-status'), ['NotRequired', 'Recruiting', 'Formed', 'Failed'])
  assert.deepEqual(valuesOf('order-status'), [1, 2, 3, 4, 5, 6, 7, 8])
  assert.deepEqual(valuesOf('payment-status'), [1, 2, 3, 4])
  assert.deepEqual(valuesOf('shipping-payment-status'), [0, 1, 2])
  assert.deepEqual(valuesOf('address-kind'), [1, 2, 3])
  assert.deepEqual(valuesOf('wish-pool-decision'), ['Pending', 'Opened', 'NotOpened'])
  assert.deepEqual(valuesOf('coupon-discount-type'), [1, 2])
  assert.deepEqual(valuesOf('point-ledger-reason'), [1, 2, 3, 4])
  assert.deepEqual(valuesOf('coupon-notification-status'), [1, 2, 3, 4])
})

test('filterStatusCodeGroups keeps whole groups on title / field match and filters rows otherwise', () => {
  assert.equal(filterStatusCodeGroups(STATUS_CODE_GROUPS, '').length, STATUS_CODE_GROUPS.length)

  const byTitle = filterStatusCodeGroups(STATUS_CODE_GROUPS, '付款狀態')
  assert.deepEqual(byTitle.map((group) => group.key), ['payment-status', 'shipping-payment-status'])
  assert.equal(byTitle[0].rows.length, 4)
  assert.equal(byTitle[1].rows.length, 3)

  const byField = filterStatusCodeGroups(STATUS_CODE_GROUPS, ' ORDERS.ORDERSTATUS ')
  assert.deepEqual(byField.map((group) => group.key), ['order-status'])

  const byLabel = filterStatusCodeGroups(STATUS_CODE_GROUPS, '流團')
  assert.deepEqual(byLabel.map((group) => group.key), ['group-buy-status'])
  assert.deepEqual(byLabel[0].rows.map((row) => row.value), ['Failed'])

  assert.deepEqual(filterStatusCodeGroups(STATUS_CODE_GROUPS, '不存在的字'), [])
})
