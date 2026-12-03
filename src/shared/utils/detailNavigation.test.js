import assert from 'node:assert/strict'
import test from 'node:test'
import { findItemIndexById, getAdjacentItem } from './detailNavigation.js'

const items = [{ id: 1 }, { id: 2 }, { id: 3 }]

test('findItemIndexById matches numeric and string ids', () => {
  assert.equal(findItemIndexById(items, 2), 1)
  assert.equal(findItemIndexById(items, '3'), 2)
  assert.equal(findItemIndexById(items, 9), -1)
  assert.equal(findItemIndexById(items, null), -1)
  assert.equal(findItemIndexById(null, 1), -1)
})

test('getAdjacentItem returns the previous / next item or null at the edges', () => {
  assert.deepEqual(getAdjacentItem(items, 2, -1), { id: 1 })
  assert.deepEqual(getAdjacentItem(items, 2, 1), { id: 3 })
  assert.equal(getAdjacentItem(items, 1, -1), null)
  assert.equal(getAdjacentItem(items, 3, 1), null)
  assert.equal(getAdjacentItem(items, 9, 1), null)
})
