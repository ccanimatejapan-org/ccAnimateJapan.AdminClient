import assert from 'node:assert/strict'
import test from 'node:test'
import {
  MODULE_NAV_ITEMS,
  NAV_BADGES,
  NAV_BADGE_UNITS,
  NAV_GROUPS,
  NAV_ICON_PATHS,
  NAV_ITEMS,
  getNavBadgeAriaLabel,
  isNavItemActive,
} from './navigation.js'

test('badges: orders, inventory and wish pool each have one badge with a spoken unit', () => {
  const badgeByKey = Object.fromEntries(NAV_ITEMS.filter((item) => item.badge).map((item) => [item.key, item.badge]))
  assert.deepEqual(badgeByKey, {
    inventory: NAV_BADGES.OUT_OF_STOCK,
    orders: NAV_BADGES.NEW_ORDERS,
    wishPools: NAV_BADGES.PENDING_WISHES,
  })
  for (const badge of Object.values(NAV_BADGES)) {
    assert.ok(NAV_BADGE_UNITS[badge], `missing unit for ${badge}`)
  }
  assert.equal(getNavBadgeAriaLabel('庫存', NAV_BADGES.OUT_OF_STOCK, 3), '庫存，有 3 項缺貨')
  assert.equal(getNavBadgeAriaLabel('訂單', NAV_BADGES.NEW_ORDERS, 0), '訂單')
})

test('every nav item has a unique key and path and a known icon', () => {
  const keys = NAV_ITEMS.map((item) => item.key)
  const paths = NAV_ITEMS.map((item) => item.path)

  assert.equal(new Set(keys).size, keys.length)
  assert.equal(new Set(paths).size, paths.length)
  for (const item of NAV_ITEMS) {
    assert.ok(NAV_ICON_PATHS[item.icon], `missing icon ${item.icon}`)
    assert.match(item.accent, /^#[0-9a-f]{6}$/i)
  }
})

test('groups keep the workflow order: home, catalog, sales, marketing, settings', () => {
  assert.deepEqual(
    NAV_GROUPS.map((group) => group.key),
    ['home', 'catalog', 'sales', 'marketing', 'settings'],
  )
})

test('module cards exclude the dashboard itself', () => {
  assert.equal(MODULE_NAV_ITEMS.some((item) => item.key === 'dashboard'), false)
  assert.equal(MODULE_NAV_ITEMS.length, NAV_ITEMS.length - 1)
})

test('isNavItemActive matches the item path and its sub pages only', () => {
  const activities = NAV_ITEMS.find((item) => item.key === 'activities')

  assert.equal(isNavItemActive(activities, '/activities'), true)
  assert.equal(isNavItemActive(activities, '/activities/42/products'), true)
  assert.equal(isNavItemActive(activities, '/activities-archive'), false)
  assert.equal(isNavItemActive(activities, '/orders'), false)
  assert.equal(isNavItemActive(activities, undefined), false)
})
