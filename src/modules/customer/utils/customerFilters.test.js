import test from 'node:test'
import assert from 'node:assert/strict'
import {
  CUSTOMER_TABS,
  getCustomerDisplayName,
  getCustomerStatusLabel,
  getCustomerTabCount,
} from './customerFilters.js'

test('tabs cover all, orders, and deleted states', () => {
  assert.deepEqual(
    CUSTOMER_TABS.map((tab) => tab.key),
    ['all', 'withOrders', 'noOrders', 'deleted'],
  )
})

// isDelete=true 就是黑名單（前台只會看到「帳號目前無法使用」頁），後台用語統一叫「黑名單」。
test('blacklisted members are labelled 黑名單 in the tab and status', () => {
  assert.equal(CUSTOMER_TABS.find((tab) => tab.key === 'deleted').label, '黑名單')
  assert.equal(getCustomerStatusLabel(false), '使用中')
  assert.equal(getCustomerStatusLabel(true), '黑名單')
})

test('tab counts fall back to zero', () => {
  assert.equal(getCustomerTabCount({ all: 4 }, 'all'), 4)
  assert.equal(getCustomerTabCount({}, 'withOrders'), 0)
})

test('display name prefers LINE name then contact name', () => {
  assert.equal(getCustomerDisplayName({ displayName: 'Ada', name: 'Lin', id: 3 }), 'Ada')
  assert.equal(getCustomerDisplayName({ name: 'Lin', id: 3 }), 'Lin')
  assert.equal(getCustomerDisplayName({ id: 3 }), '#3')
})
