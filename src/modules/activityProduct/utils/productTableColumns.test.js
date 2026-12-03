import { test } from 'node:test'
import assert from 'node:assert/strict'

import { createProductTableColumns } from './productTableColumns.js'
import { getVisibleColumns } from '@/shared/utils/tableColumns'

const deps = {
  getProductTypeName: (id) => `type-${id}`,
  getCostTwd: (product) => product.cost,
  stripHtml: (value) => `stripped:${value}`,
}

const keys = (columns) => columns.map((column) => column.key)

test('createProductTableColumns keeps every sortable column and ends with actions', () => {
  const columns = createProductTableColumns(deps)

  assert.deepEqual(keys(columns), [
    'name',
    'price',
    'amount',
    'stockStatus',
    'productType',
    'costTwd',
    'activityKind',
    'info',
    'updatedAt',
    'actions',
  ])
  assert.equal(columns.find((column) => column.key === 'actions').sortable, false)
})

test('the product table shows only name, price, stock, stock status and actions', () => {
  assert.deepEqual(keys(getVisibleColumns(createProductTableColumns(deps))), [
    'name',
    'price',
    'amount',
    'stockStatus',
    'actions',
  ])
})

test('createProductTableColumns inserts a visible orderedAmount after amount and can drop actions', () => {
  const withOrdered = createProductTableColumns({ ...deps, includeOrderedAmount: true })
  assert.deepEqual(keys(getVisibleColumns(withOrdered)), [
    'name',
    'price',
    'amount',
    'orderedAmount',
    'stockStatus',
    'actions',
  ])

  const noActions = createProductTableColumns({ ...deps, includeActions: false })
  assert.equal(noActions.some((column) => column.key === 'actions'), false)
})

test('the default sort column (updatedAt) stays defined even though it is hidden', () => {
  const updatedAt = createProductTableColumns(deps).find((column) => column.key === 'updatedAt')
  assert.equal(updatedAt.hidden, true)
  assert.equal(updatedAt.sortable, true)
})

test('createProductTableColumns getValue helpers delegate to the injected dependencies', () => {
  const byKey = Object.fromEntries(
    createProductTableColumns(deps).map((column) => [column.key, column]),
  )

  assert.equal(byKey.productType.getValue({ productTypeId: 7 }), 'type-7')
  assert.equal(byKey.costTwd.getValue({ cost: 42 }), 42)
  assert.equal(byKey.price.getValue({ price: '12' }), 12)
  assert.equal(byKey.info.getValue({ info: '<b>x</b>' }), 'stripped:<b>x</b>')
  assert.equal(byKey.activityKind.getValue({ isPreOrder: true }), '預購')
  assert.equal(byKey.stockStatus.getValue({ isOutStock: true }), '缺貨')
  assert.equal(byKey.updatedAt.getValue({ updateAt: 'u', createdAt: 'c' }), 'u')
  assert.equal(byKey.updatedAt.getValue({ createdAt: 'c' }), 'c')
})
