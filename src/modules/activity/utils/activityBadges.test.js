import assert from 'node:assert/strict'
import test from 'node:test'
import { getActivityStatusBadgeClass, getGroupBuyBadgeClass, getPreOrderBadgeClass } from './activityBadges.js'

test('activity status badge colors: not started / active / ended', () => {
  assert.equal(getActivityStatusBadgeClass(0), 'status-badge--not-started')
  assert.equal(getActivityStatusBadgeClass(1), 'status-badge--active')
  assert.equal(getActivityStatusBadgeClass('1'), 'status-badge--active')
  assert.equal(getActivityStatusBadgeClass(2), 'status-badge--ended')
  assert.equal(getActivityStatusBadgeClass(99), 'status-badge--not-started')
  assert.equal(getActivityStatusBadgeClass(undefined), 'status-badge--not-started')
})

test('pre-order and group-buy badge colors', () => {
  assert.equal(getPreOrderBadgeClass({ isPreOrder: true }), 'preorder-badge--preorder')
  assert.equal(getPreOrderBadgeClass({ isPreOrder: false }), 'preorder-badge--open')
  assert.equal(getGroupBuyBadgeClass('Recruiting'), 'groupbuy-badge--recruiting')
  assert.equal(getGroupBuyBadgeClass('Formed'), 'groupbuy-badge--formed')
  assert.equal(getGroupBuyBadgeClass('Failed'), 'groupbuy-badge--failed')
  assert.equal(getGroupBuyBadgeClass('NotRequired'), 'groupbuy-badge--none')
})
