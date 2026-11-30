import { test } from 'node:test'
import assert from 'node:assert/strict'

import { createCustomerTableColumns } from './customerTableColumns.js'
import { getVisibleColumns } from '@/shared/utils/tableColumns'

const keys = (columns) => columns.map((column) => column.key)

test('createCustomerTableColumns keeps email and phone defined but hidden', () => {
  const columns = createCustomerTableColumns()

  assert.deepEqual(keys(columns), [
    'name',
    'email',
    'phone',
    'orderCount',
    'totalSpent',
    'lastOrderedAt',
    'status',
    'actions',
  ])
  assert.deepEqual(keys(getVisibleColumns(columns)), [
    'name',
    'orderCount',
    'totalSpent',
    'lastOrderedAt',
    'status',
    'actions',
  ])
})

test('createCustomerTableColumns getValue helpers coerce values', () => {
  const byKey = Object.fromEntries(createCustomerTableColumns().map((column) => [column.key, column]))

  assert.equal(byKey.email.getValue({}), '')
  assert.equal(byKey.orderCount.getValue({ orderCount: '3' }), 3)
  assert.equal(byKey.totalSpent.getValue({}), 0)
  assert.equal(byKey.status.getValue({ isDelete: true }), 1)
  assert.equal(byKey.lastOrderedAt.getValue({}).getTime(), 0)
})
