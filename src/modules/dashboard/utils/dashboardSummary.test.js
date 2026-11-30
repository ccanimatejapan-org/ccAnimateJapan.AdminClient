import { test } from 'node:test'
import assert from 'node:assert/strict'

import {
  EMPTY_DASHBOARD_SUMMARY,
  arrivalActivityOrdersRoute,
  buildActivityPrimaryAction,
  buildActivityTodoItems,
  buildArrivalActivityChips,
  buildDashboardTotals,
  describeActivityMeta,
  formatDashboardDate,
  formatShippingPeriod,
  normalizeDashboardSummary,
  recentOrderRoute,
} from './dashboardSummary.js'

test('normalize fills missing or invalid counts with 0 and drops activities without an id', () => {
  assert.deepEqual(normalizeDashboardSummary(null), {
    ...EMPTY_DASHBOARD_SUMMARY,
    activities: [],
    arrivalActivities: [],
    recentOrders: [],
  })

  const summary = normalizeDashboardSummary({
    newOrderCount: '3',
    awaitingPaymentOrderCount: -1,
    outOfStockProductCount: 2,
    activities: [
      { activityId: 7, activityName: '  ', isPreOrder: 0, newOrderCount: 1, needsStorePickupUrl: 1 },
      { activityId: 0, activityName: 'broken' },
    ],
  })

  assert.equal(summary.newOrderCount, 3)
  assert.equal(summary.awaitingPaymentOrderCount, 0)
  assert.equal(summary.outOfStockProductCount, 2)
  assert.equal(summary.pendingWishCount, 0)
  assert.deepEqual(summary.activities, [
    {
      activityId: 7,
      activityName: '#7',
      activityStatus: 0,
      activeEndTime: null,
      isPreOrder: false,
      newOrderCount: 1,
      awaitingPaymentOrderCount: 0,
      outOfStockProductCount: 0,
      needsStorePickupUrl: true,
    },
  ])
})

test('totals always list the four todo counts in order', () => {
  const totals = buildDashboardTotals({
    newOrderCount: 1,
    awaitingPaymentOrderCount: 0,
    outOfStockProductCount: 4,
    pendingWishCount: 2,
  })
  assert.deepEqual(
    totals.map((total) => [total.key, total.count, total.to.name]),
    [
      ['newOrders', 1, 'Orders'],
      ['awaitingPayment', 0, 'Orders'],
      ['outOfStock', 4, 'Inventory'],
      ['pendingWishes', 2, 'WishPools'],
    ],
  )
})

test('activity todo items only list what needs doing and link to the right page', () => {
  const items = buildActivityTodoItems({
    activityId: 12,
    newOrderCount: 2,
    awaitingPaymentOrderCount: 0,
    outOfStockProductCount: 3,
    needsStorePickupUrl: true,
  })

  assert.deepEqual(
    items.map((item) => [item.key, item.label, item.to.name, item.to.query.activityId]),
    [
      ['newOrders', '2 筆新訂單', 'Orders', '12'],
      ['outOfStock', '3 項缺貨', 'Inventory', '12'],
      ['storePickupUrl', '未設定賣貨便連結', 'Orders', '12'],
    ],
  )
  assert.deepEqual(
    buildActivityTodoItems({ activityId: 1, newOrderCount: 0, awaitingPaymentOrderCount: 0, outOfStockProductCount: 0 }),
    [],
  )
})

test('normalize keeps the activity status and a valid end time', () => {
  const [activity] = normalizeDashboardSummary({
    activities: [{ activityId: 3, activityStatus: '4', activeEndTime: '2026-11-28T12:00:00Z' }],
  }).activities
  assert.equal(activity.activityStatus, 4)
  assert.equal(activity.activeEndTime, '2026-11-28T12:00:00Z')

  const [broken] = normalizeDashboardSummary({ activities: [{ activityId: 3, activeEndTime: 'not a date' }] }).activities
  assert.equal(broken.activeEndTime, null)
})

test('primary action picks the most urgent todo for the row', () => {
  const base = { activityId: 5, newOrderCount: 0, awaitingPaymentOrderCount: 0, outOfStockProductCount: 0, needsStorePickupUrl: false }
  const pick = (overrides) => {
    const action = buildActivityPrimaryAction({ ...base, ...overrides })
    return action && [action.label, action.to.name, action.to.query.activityId]
  }

  assert.deepEqual(pick({ newOrderCount: 1, needsStorePickupUrl: true, outOfStockProductCount: 2 }), ['寄確認信', 'Orders', '5'])
  assert.deepEqual(pick({ needsStorePickupUrl: true, outOfStockProductCount: 2 }), ['設定連結', 'Orders', '5'])
  assert.deepEqual(pick({ outOfStockProductCount: 2, awaitingPaymentOrderCount: 3 }), ['去進貨', 'Inventory', '5'])
  assert.deepEqual(pick({ awaitingPaymentOrderCount: 3 }), ['看待付款', 'Orders', '5'])
  assert.equal(pick({}), null)
})

test('activity meta shows kind, status and deadline', () => {
  const end = new Date(2026, 10, 28, 20, 5)
  assert.equal(
    describeActivityMeta({ isPreOrder: true, activityStatus: 4, activeEndTime: end.toISOString() }),
    '預購 · 已結束 11/28',
  )
  assert.equal(
    describeActivityMeta({ isPreOrder: false, activityStatus: 3, activeEndTime: end.toISOString() }),
    '現貨 · 活動開始 · 11/28 20:05 截止',
  )
  assert.equal(describeActivityMeta({ isPreOrder: false, activityStatus: 4, activeEndTime: null }), '現貨 · 已結束')
})

test('dashboard date uses the Chinese weekday', () => {
  assert.equal(formatDashboardDate(new Date(2026, 10, 30)), '2026/11/30（一）')
})

test('normalize keeps arrival activities in order and drops rows without an id', () => {
  const summary = normalizeDashboardSummary({
    arrivalActivities: [
      {
        activityId: 9,
        activityName: '',
        isPreOrder: 1,
        officialShippingStartTime: '2026-11-25T00:00:00Z',
        officialShippingEndTime: 'nope',
        validOrderCount: '4',
        notStockedOrderCount: -2,
      },
      { activityId: 0, activityName: 'broken' },
      { activityId: 2, activityName: '冬季預購' },
    ],
  })

  assert.deepEqual(summary.arrivalActivities, [
    {
      activityId: 9,
      activityName: '#9',
      isPreOrder: true,
      officialShippingStartTime: '2026-11-25T00:00:00Z',
      officialShippingEndTime: null,
      validOrderCount: 4,
      notStockedOrderCount: 0,
    },
    {
      activityId: 2,
      activityName: '冬季預購',
      isPreOrder: false,
      officialShippingStartTime: null,
      officialShippingEndTime: null,
      validOrderCount: 0,
      notStockedOrderCount: 0,
    },
  ])
})

test('arrival activity chips always show valid orders and only show not-stocked when there are some', () => {
  assert.deepEqual(
    buildArrivalActivityChips({ validOrderCount: 5, notStockedOrderCount: 3 }).map((chip) => [chip.label, chip.tone]),
    [
      ['5 筆有效訂單', 'orders'],
      ['3 筆待入庫', 'inventory'],
    ],
  )
  assert.deepEqual(
    buildArrivalActivityChips({ validOrderCount: 2, notStockedOrderCount: 0 }).map((chip) => chip.key),
    ['validOrders'],
  )
  assert.deepEqual(arrivalActivityOrdersRoute({ activityId: 9 }), { name: 'Orders', query: { activityId: '9' } })
})

test('normalize keeps recent orders in backend order, flags unprocessed ones and drops rows without an id', () => {
  const { recentOrders } = normalizeDashboardSummary({
    recentOrders: [
      { id: 6, orderNo: ' CC06 ', activityId: 3, activityName: '活動', subscriberName: '小明', orderStatus: 1, grandTotal: '1200', createdAt: '2026-11-29T04:00:00Z' },
      { id: 0 },
      { id: 2, orderStatus: '8', activityId: 0, createdAt: 'bad' },
    ],
  })

  assert.deepEqual(recentOrders, [
    {
      id: 6,
      orderNo: 'CC06',
      activityId: 3,
      activityName: '活動',
      subscriberName: '小明',
      orderStatus: 1,
      isUnprocessed: true,
      grandTotal: 1200,
      createdAt: '2026-11-29T04:00:00Z',
    },
    {
      id: 2,
      orderNo: '',
      activityId: null,
      activityName: '',
      subscriberName: '',
      orderStatus: 8,
      isUnprocessed: false,
      grandTotal: 0,
      createdAt: null,
    },
  ])
  assert.deepEqual(recentOrderRoute(recentOrders[0]), { name: 'Orders', query: { activityId: '3', orderId: '6' } })
  assert.deepEqual(recentOrderRoute(recentOrders[1]), { name: 'Orders', query: { orderId: '2' } })
})

test('shipping period shows month/day and collapses a single-day period', () => {
  const start = new Date(2026, 11, 1, 9, 0).toISOString()
  const end = new Date(2026, 11, 15, 18, 0).toISOString()
  assert.equal(formatShippingPeriod({ officialShippingStartTime: start, officialShippingEndTime: end }), '12/01 – 12/15')
  assert.equal(formatShippingPeriod({ officialShippingStartTime: start, officialShippingEndTime: start }), '12/01')
  assert.equal(formatShippingPeriod({ officialShippingStartTime: null, officialShippingEndTime: end }), '12/15')
  assert.equal(formatShippingPeriod({ officialShippingStartTime: null, officialShippingEndTime: null }), '')
})
