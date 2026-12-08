import { test } from 'node:test'
import assert from 'node:assert/strict'

import {
  ADDRESS_KIND_OPTIONS,
  DEFAULT_SYSTEM_CODE_KIND,
  STATUS_REFERENCE_TAB,
  SYSTEM_CODE_KINDS,
  formatUsageSummary,
  getAddressKindLabel,
  getSystemCodeKind,
  getTotalUsage,
  getUsageCounts,
  isStatusReferenceTab,
} from './systemCodeKinds.js'

test('system code kinds match the backend route whitelist', () => {
  assert.deepEqual(
    SYSTEM_CODE_KINDS.map((kind) => kind.key),
    ['animate-types', 'activity-types', 'product-types', 'delivery-types'],
  )
  assert.equal(DEFAULT_SYSTEM_CODE_KIND, 'animate-types')
})

test('only animate types carry an image', () => {
  assert.deepEqual(
    SYSTEM_CODE_KINDS.filter((kind) => kind.hasImage).map((kind) => kind.key),
    ['animate-types'],
  )
})

test('delivery types cannot be created, keep one enabled and show the address kind', () => {
  const delivery = getSystemCodeKind('delivery-types')
  assert.equal(delivery.canCreate, false)
  assert.equal(delivery.keepOneEnabled, true)
  assert.equal(delivery.hasAddressKind, true)
  assert.deepEqual(
    SYSTEM_CODE_KINDS.filter((kind) => kind.canCreate).map((kind) => kind.key),
    ['animate-types', 'activity-types', 'product-types'],
  )
})

test('status reference tab is not an editable kind', () => {
  assert.equal(getSystemCodeKind(STATUS_REFERENCE_TAB.key), null)
  assert.equal(isStatusReferenceTab('status-codes'), true)
  assert.equal(isStatusReferenceTab('delivery-types'), false)
})

test('address kind labels follow STATUS_CODES.md group 9', () => {
  assert.deepEqual(ADDRESS_KIND_OPTIONS.map((option) => option.value), [1, 2, 3])
  assert.equal(getAddressKindLabel(1), '賣貨便')
  assert.equal(getAddressKindLabel('3'), '宅配地址')
  assert.equal(getAddressKindLabel(9), '#9')
  assert.equal(getAddressKindLabel(null), '')
})

test('getSystemCodeKind returns null for unknown keys', () => {
  assert.equal(getSystemCodeKind('product-types').label, '商品種類')
  assert.equal(getSystemCodeKind('shipping-types'), null)
  assert.equal(getSystemCodeKind(undefined), null)
})

test('usage counts follow each kind', () => {
  const animate = getSystemCodeKind('animate-types')
  const product = getSystemCodeKind('product-types')
  const item = { activityCount: 3, wishPoolCount: '1', productCount: 9 }

  assert.deepEqual(getUsageCounts(animate, item), [
    { label: '活動', count: 3 },
    { label: '許願', count: 1 },
  ])
  assert.equal(getTotalUsage(animate, item), 4)
  assert.equal(getTotalUsage(product, item), 9)
  assert.equal(formatUsageSummary(animate, item), '活動 3・許願 1')
  assert.equal(formatUsageSummary(product, { productCount: 0 }), '尚未使用')

  const delivery = getSystemCodeKind('delivery-types')
  assert.equal(formatUsageSummary(delivery, { orderCount: 12, addressCount: 3 }), '訂單 12・會員地址 3')
})
