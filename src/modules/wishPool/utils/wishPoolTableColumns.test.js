import { test } from 'node:test'
import assert from 'node:assert/strict'

import { createWishPoolTableColumns } from './wishPoolTableColumns.js'
import { getVisibleColumns } from '@/shared/utils/tableColumns'

const keys = (columns) => columns.map((column) => column.key)

test('the wish pool list shows product, reactions, decision, created time and actions', () => {
  assert.deepEqual(keys(getVisibleColumns(createWishPoolTableColumns())), [
    'animateTypeName',
    'reactionCount',
    'groupBuyDecision',
    'createdAt',
    'actions',
  ])
})

test('hidden wish pool columns stay defined and sortable (the default sort is createdAt)', () => {
  const columns = createWishPoolTableColumns()
  const hidden = columns.filter((column) => column.hidden)

  assert.deepEqual(keys(hidden), ['id', 'activityName', 'productImageUrl', 'productUrl'])
  assert.ok(hidden.every((column) => column.sortable))
  assert.equal(columns.find((column) => column.key === 'createdAt').hidden, undefined)
})

test('wish pool getValue helpers coerce values', () => {
  const byKey = Object.fromEntries(createWishPoolTableColumns().map((column) => [column.key, column]))

  assert.equal(byKey.id.getValue({ id: '7' }), 7)
  assert.equal(byKey.reactionCount.getValue({}), 0)
  assert.equal(byKey.animateTypeName.getValue({}), '')
  assert.equal(byKey.createdAt.getValue({}).getTime(), 0)
})
