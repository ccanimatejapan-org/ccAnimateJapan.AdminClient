import { test } from 'node:test'
import assert from 'node:assert/strict'

import {
  INVENTORY_MODES,
  UNCLASSIFIED_ACTIVITY_ID,
  UNCLASSIFIED_ACTIVITY_NAME,
  UNNAMED_ACTIVITY_NAME,
  countInventoryProductsByMode,
  createInventoryActivityCollapseKey,
  createInventoryActivityGroups,
  filterInventoryProductsByActivity,
  filterInventoryProductsByInventoryVisibility,
  filterInventoryProductsByMode,
  getInventoryModeEmptyText,
  pickInventoryModeWithProducts,
} from './inventoryProductGroups.js'

test('filters products to one activity, or returns all for an invalid activity id', () => {
  const products = [
    { id: 1, activityId: 10 },
    { id: 2, activityId: '10' },
    { id: 3, activityId: 11 },
  ]

  assert.deepEqual(filterInventoryProductsByActivity(products, 10).map((p) => p.id), [1, 2])
  assert.deepEqual(filterInventoryProductsByActivity(products, '11').map((p) => p.id), [3])
  assert.deepEqual(filterInventoryProductsByActivity(products, 99), [])
  assert.equal(filterInventoryProductsByActivity(products, ''), products)
  assert.equal(filterInventoryProductsByActivity(products, undefined), products)
  assert.equal(filterInventoryProductsByActivity(products, 'abc'), products)
})

test('keeps the current inventory mode when it has products, otherwise switches to the other mode', () => {
  const preOrderOnly = [{ id: 1, isPreOrder: true }]
  const mixed = [{ id: 1, isPreOrder: true }, { id: 2, isPreOrder: false }]

  assert.equal(pickInventoryModeWithProducts(preOrderOnly, INVENTORY_MODES.readyStock), INVENTORY_MODES.preOrder)
  assert.equal(pickInventoryModeWithProducts(mixed, INVENTORY_MODES.readyStock), INVENTORY_MODES.readyStock)
  assert.equal(pickInventoryModeWithProducts(mixed, INVENTORY_MODES.preOrder), INVENTORY_MODES.preOrder)
  assert.equal(
    pickInventoryModeWithProducts([{ id: 2, isPreOrder: false }], INVENTORY_MODES.preOrder),
    INVENTORY_MODES.readyStock,
  )
  assert.equal(pickInventoryModeWithProducts([], INVENTORY_MODES.preOrder), INVENTORY_MODES.preOrder)
})

test('puts false and missing isPreOrder values in ready-stock mode', () => {
  const products = [
    { id: 1, isPreOrder: false },
    { id: 2, isPreOrder: true },
    { id: 3 },
    { id: 4, isPreOrder: null },
  ]

  assert.deepEqual(
    filterInventoryProductsByMode(products, INVENTORY_MODES.readyStock).map((product) => product.id),
    [1, 3, 4],
  )
})

test('puts only strict true isPreOrder values in pre-order mode', () => {
  const products = [
    { id: 1, isPreOrder: false },
    { id: 2, isPreOrder: true },
    { id: 3 },
  ]

  assert.deepEqual(
    filterInventoryProductsByMode(products, INVENTORY_MODES.preOrder).map((product) => product.id),
    [2],
  )
})

test('counts filtered products for both inventory modes', () => {
  const products = [
    { id: 1, isPreOrder: false },
    { id: 2, isPreOrder: true },
    { id: 3, isPreOrder: true },
    { id: 4 },
  ]

  assert.deepEqual(countInventoryProductsByMode(products), {
    [INVENTORY_MODES.readyStock]: 2,
    [INVENTORY_MODES.preOrder]: 2,
  })
})

test('hides pre-order products whose amount and orderedAmount are both zero', () => {
  const products = [
    { id: 1, isPreOrder: true, amount: 0, orderedAmount: 0 },
    { id: 2, isPreOrder: true, amount: 2, orderedAmount: 0 },
    { id: 3, isPreOrder: true, amount: -3, orderedAmount: 0 },
    { id: 4, isPreOrder: true, amount: 0, orderedAmount: 7 },
  ]

  assert.deepEqual(
    filterInventoryProductsByInventoryVisibility(products).map((product) => product.id),
    [2, 3, 4],
  )
})

// 複製活動產生或已賣完、庫存 0 的現貨商品，必須能在庫存管理看到，才能進貨（商品編輯裡的數量欄是唯讀的，庫存只能從這裡異動）。
test('keeps ready-stock products with zero stock so they can be stocked in', () => {
  const products = [
    { id: 1, isPreOrder: false, amount: 0, orderedAmount: 0, activityStatus: 1 },
    { id: 2, isPreOrder: false, amount: 0, orderedAmount: 0, activityStatus: 0 },
    { id: 3, amount: 0, orderedAmount: 0 },
    { id: 4, isPreOrder: null, amount: 0, orderedAmount: 0, activityStatus: null },
  ]

  assert.deepEqual(
    filterInventoryProductsByInventoryVisibility(products).map((product) => product.id),
    [1, 2, 3, 4],
  )
})

test('hides zero-stock ready-stock products only once their activity has ended (status 2)', () => {
  const products = [
    { id: 1, isPreOrder: false, amount: 0, orderedAmount: 0, activityStatus: 2 },
    { id: 2, isPreOrder: false, amount: 0, orderedAmount: 0, activityStatus: '2' },
    { id: 3, isPreOrder: false, amount: 0, orderedAmount: 0, activityStatus: 1 },
  ]

  assert.deepEqual(
    filterInventoryProductsByInventoryVisibility(products).map((product) => product.id),
    [3],
  )
})

test('keeps products of an ended activity that still have stock or ordered quantity', () => {
  const products = [
    { id: 1, isPreOrder: false, amount: 5, orderedAmount: 0, activityStatus: 2 },
    { id: 2, isPreOrder: false, amount: 0, orderedAmount: 3, activityStatus: 2 },
    { id: 3, isPreOrder: true, amount: 0, orderedAmount: 3, activityStatus: 2 },
  ]

  assert.deepEqual(
    filterInventoryProductsByInventoryVisibility(products).map((product) => product.id),
    [1, 2, 3],
  )
})

test('keeps products with either amount or orderedAmount non-zero, including negative values', () => {
  const products = [
    { id: 1, isPreOrder: true, amount: 0, orderedAmount: -2 },
    { id: 2, isPreOrder: true, amount: 5, orderedAmount: 0 },
    { id: 3, isPreOrder: true, amount: 0, orderedAmount: 0 },
  ]

  assert.deepEqual(
    filterInventoryProductsByInventoryVisibility(products).map((product) => product.id),
    [1, 2],
  )
})

test('counts only visible products for ready and pre-order modes', () => {
  const products = [
    { id: 1, isPreOrder: false, amount: 0, orderedAmount: 0, activityStatus: 2 },
    { id: 2, isPreOrder: false, amount: 0, orderedAmount: 10 },
    { id: 3, isPreOrder: true, amount: -4, orderedAmount: 0 },
    { id: 4, isPreOrder: true, amount: 0, orderedAmount: 0 },
  ]
  const visibleProducts = filterInventoryProductsByInventoryVisibility(products)

  assert.deepEqual(countInventoryProductsByMode(visibleProducts), {
    [INVENTORY_MODES.readyStock]: 1,
    [INVENTORY_MODES.preOrder]: 1,
  })
})

test('keeps only visible products in activity groups', () => {
  const products = [
    { id: 'zero', activityId: 10, activityName: '活動 A', isPreOrder: true, amount: 0, orderedAmount: 0 },
    { id: 'non-zero', activityId: 10, activityName: '活動 A', amount: 1, orderedAmount: 0 },
    { id: 'negative', activityId: 10, activityName: '活動 A', amount: -1, orderedAmount: 2 },
  ]
  const visibleProducts = filterInventoryProductsByInventoryVisibility(products)
  const groups = createInventoryActivityGroups(visibleProducts)

  assert.equal(groups.length, 1)
  assert.equal(groups[0].activityName, '活動 A')
  assert.equal(groups[0].count, 2)
  assert.deepEqual(groups[0].products.map((product) => product.id), [
    'non-zero',
    'negative',
  ])
})

test('drops activity groups that become empty after visibility filtering', () => {
  const products = [
    { id: 1, activityId: 10, isPreOrder: true, amount: 0, orderedAmount: 0 },
    { id: 2, activityId: 10, isPreOrder: true, amount: 0, orderedAmount: 0 },
  ]
  const visibleProducts = filterInventoryProductsByInventoryVisibility(products)

  assert.deepEqual(createInventoryActivityGroups(visibleProducts), [])
})

test('groups products with the same activity id and preserves product order', () => {
  const products = [
    { id: 'second', activityId: 10, activityName: '活動 A' },
    { id: 'first', activityId: 10, activityName: '活動 A' },
  ]

  const groups = createInventoryActivityGroups(products)

  assert.equal(groups.length, 1)
  assert.equal(groups[0].activityId, 10)
  assert.equal(groups[0].activityName, '活動 A')
  assert.equal(groups[0].count, 2)
  assert.deepEqual(groups[0].products.map((product) => product.id), ['second', 'first'])
})

test('sorts separate activity groups by numeric activity id descending', () => {
  const products = [
    { id: 1, activityId: 3, activityName: '舊活動' },
    { id: 2, activityId: '12', activityName: '新活動' },
    { id: 3, activityId: 7, activityName: '中間活動' },
  ]

  assert.deepEqual(
    createInventoryActivityGroups(products).map((group) => group.activityId),
    [12, 7, 3],
  )
})

test('puts invalid activity ids in one final unclassified group', () => {
  const products = [
    { id: 1, activityId: 10, activityName: '活動 A' },
    { id: 2, activityId: null, activityName: '' },
    { id: 3, activityName: '缺少 ID' },
    { id: 4, activityId: 0, activityName: '無效 ID' },
  ]

  const unclassifiedGroup = createInventoryActivityGroups(products).at(-1)

  assert.equal(unclassifiedGroup.activityId, UNCLASSIFIED_ACTIVITY_ID)
  assert.equal(unclassifiedGroup.activityName, UNCLASSIFIED_ACTIVITY_NAME)
  assert.deepEqual(unclassifiedGroup.products.map((product) => product.id), [2, 3, 4])
})

test('uses unnamed activity text when a valid id has no name', () => {
  const groups = createInventoryActivityGroups([
    { id: 1, activityId: 10, activityName: '' },
  ])

  assert.equal(groups[0].activityName, UNNAMED_ACTIVITY_NAME)
})

test('uses a later non-empty activity name for the same group', () => {
  const groups = createInventoryActivityGroups([
    { id: 1, activityId: 10, activityName: '' },
    { id: 2, activityId: 10, activityName: '活動 A' },
  ])

  assert.equal(groups[0].activityName, '活動 A')
})

test('returns an empty group list for an empty or missing product list', () => {
  assert.deepEqual(createInventoryActivityGroups([]), [])
  assert.deepEqual(createInventoryActivityGroups(), [])
})

test('does not mutate the input array or product objects', () => {
  const firstProduct = { id: 1, activityId: 2, activityName: '活動 A' }
  const secondProduct = { id: 2, activityId: 1, activityName: '活動 B' }
  const products = [firstProduct, secondProduct]

  const groups = createInventoryActivityGroups(products)

  assert.deepEqual(products, [firstProduct, secondProduct])
  assert.equal(groups[0].products[0], firstProduct)
  assert.equal(groups[1].products[0], secondProduct)
})

test('does not mutate the input array passed to visibility filtering', () => {
  const firstProduct = { id: 1, isPreOrder: true, amount: 0, orderedAmount: 0 }
  const secondProduct = { id: 2, isPreOrder: true, amount: 1, orderedAmount: 0 }
  const products = [firstProduct, secondProduct]

  const visibleProducts = filterInventoryProductsByInventoryVisibility(products)

  assert.deepEqual(products, [firstProduct, secondProduct])
  assert.equal(visibleProducts[0], secondProduct)
})

test('creates mode-specific collapse keys including unclassified groups', () => {
  assert.equal(
    createInventoryActivityCollapseKey(INVENTORY_MODES.readyStock, 10),
    'readyStock:10',
  )
  assert.equal(
    createInventoryActivityCollapseKey(INVENTORY_MODES.preOrder, 10),
    'preOrder:10',
  )
  assert.equal(
    createInventoryActivityCollapseKey(
      INVENTORY_MODES.readyStock,
      UNCLASSIFIED_ACTIVITY_ID,
    ),
    'readyStock:unclassified',
  )
})

test('returns mode-specific empty text before and after filters', () => {
  assert.equal(
    getInventoryModeEmptyText({
      mode: INVENTORY_MODES.readyStock,
      modeTotalCount: 0,
      modeFilteredCount: 0,
    }),
    '目前沒有現貨商品',
  )
  assert.equal(
    getInventoryModeEmptyText({
      mode: INVENTORY_MODES.preOrder,
      modeTotalCount: 0,
      modeFilteredCount: 0,
    }),
    '目前沒有預購商品',
  )
  assert.equal(
    getInventoryModeEmptyText({
      mode: INVENTORY_MODES.readyStock,
      modeTotalCount: 3,
      modeFilteredCount: 0,
    }),
    '沒有符合篩選條件的商品',
  )
  assert.equal(
    getInventoryModeEmptyText({
      mode: INVENTORY_MODES.preOrder,
      modeTotalCount: 3,
      modeFilteredCount: 2,
    }),
    '',
  )
})
