import { test } from 'node:test'
import assert from 'node:assert/strict'

import {
  SEARCH_KEYWORD_MAX_LENGTH,
  SEARCH_RESULT_LIMIT,
  buildSearchResultGroups,
  isGlobalSearchShortcut,
  moveActiveIndex,
  normalizeSearchKeyword,
} from './globalSearch.js'

test('keyword is trimmed and capped', () => {
  assert.equal(normalizeSearchKeyword('  #123 '), '#123')
  assert.equal(normalizeSearchKeyword(null), '')
  assert.equal(normalizeSearchKeyword('a'.repeat(300)).length, SEARCH_KEYWORD_MAX_LENGTH)
})

test('Ctrl+K and ⌘K open search; other combinations do not', () => {
  assert.equal(isGlobalSearchShortcut({ ctrlKey: true, key: 'k' }), true)
  assert.equal(isGlobalSearchShortcut({ metaKey: true, key: 'K' }), true)
  assert.equal(isGlobalSearchShortcut({ ctrlKey: true, shiftKey: true, key: 'K' }), false)
  assert.equal(isGlobalSearchShortcut({ ctrlKey: true, altKey: true, key: 'k' }), false)
  assert.equal(isGlobalSearchShortcut({ key: 'k' }), false)
  assert.equal(isGlobalSearchShortcut(null), false)
})

test('order results link to the order in its activity; customer results open the customer', () => {
  const groups = buildSearchResultGroups({
    orders: [
      { id: 5, orderNo: 'CJ001', subscriberName: '王小明', memberDisplayName: 'Ming', activityId: 9, activityName: '冬季團', orderStatus: 3 },
      { id: 6, subscriberName: '', activityId: null, orderStatus: 1 },
      { id: null },
    ],
    customers: [{ id: 3, displayName: 'Amy', name: '林愛美', email: 'amy@example.com', orderCount: 2 }],
  })

  assert.deepEqual(groups.map((group) => [group.type, group.items.length]), [['order', 2], ['customer', 1]])

  const [first, second] = groups[0].items
  assert.equal(first.title, 'CJ001　王小明')
  assert.equal(first.subtitle, 'Ming · 冬季團')
  assert.equal(first.meta, '顧客已付款')
  assert.deepEqual(first.to, { name: 'Orders', query: { activityId: '9', orderId: '5' } })
  assert.equal(second.title, '#6　（未填姓名）')
  assert.deepEqual(second.to, { name: 'Orders', query: { orderId: '6' } })

  const customer = groups[1].items[0]
  assert.equal(customer.title, 'Amy')
  assert.equal(customer.subtitle, '林愛美 · amy@example.com')
  assert.equal(customer.meta, '2 筆訂單')
  assert.deepEqual(customer.to, { name: 'Customers', query: { customerId: '3' } })
})

test('blacklisted customers show 黑名單 instead of an order count', () => {
  const [group] = buildSearchResultGroups({ customers: [{ id: 4, displayName: 'Ben', isDelete: true, orderCount: 5 }] })
  assert.equal(group.items[0].meta, '黑名單')
})

test('each group is capped and empty groups are dropped', () => {
  const orders = Array.from({ length: SEARCH_RESULT_LIMIT + 3 }, (_, index) => ({ id: index + 1, orderStatus: 1 }))
  const groups = buildSearchResultGroups({ orders, customers: [] })
  assert.equal(groups.length, 1)
  assert.equal(groups[0].items.length, SEARCH_RESULT_LIMIT)
  assert.deepEqual(buildSearchResultGroups(), [])
})

test('active index wraps around and starts from the right end', () => {
  assert.equal(moveActiveIndex(-1, 1, 3), 0)
  assert.equal(moveActiveIndex(-1, -1, 3), 2)
  assert.equal(moveActiveIndex(2, 1, 3), 0)
  assert.equal(moveActiveIndex(0, -1, 3), 2)
  assert.equal(moveActiveIndex(0, 1, 0), -1)
})
