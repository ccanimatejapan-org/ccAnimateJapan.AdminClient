import { test } from 'node:test'
import assert from 'node:assert/strict'

import { describeStockTransaction, getStockLimitError, getStockTransactionDeleteNote } from './stockTransactionRules.js'

test('getStockLimitError accepts normal values and values exactly at the limit', () => {
  assert.equal(getStockLimitError({ amount: 5, unitValue: 200, inOrOut: true }), '')
  assert.equal(getStockLimitError({ amount: 100_000, unitValue: 100_000_000, inOrOut: true }), '')
  assert.equal(getStockLimitError({ amount: 1, unitValue: 100_000_000, inOrOut: false }), '')
})

test('getStockLimitError rejects a quantity above the limit', () => {
  assert.match(getStockLimitError({ amount: 100_001, unitValue: 200, inOrOut: true }), /數量/)
})

test('getStockLimitError names the unit value that is above the limit', () => {
  assert.match(getStockLimitError({ amount: 5, unitValue: 100_000_001, inOrOut: true }), /單位成本/)
  assert.match(getStockLimitError({ amount: 5, unitValue: 100_000_001, inOrOut: false }), /單位售價/)
})

test('describeStockTransaction names the type and quantity', () => {
  assert.equal(describeStockTransaction({ inOrOut: true, amount: 1200 }), '進貨 1,200 件')
  assert.equal(describeStockTransaction({ inOrOut: false, amount: 2 }), '出貨 2 件')
})

test('getStockTransactionDeleteNote says how stock changes, and that a stock-out keeps the order shipped', () => {
  assert.equal(getStockTransactionDeleteNote({ inOrOut: true, amount: 5 }), '庫存會減少 5 件。')
  assert.equal(getStockTransactionDeleteNote({ inOrOut: false, amount: 2 }), '庫存會加回 2 件，訂單仍維持已出貨。')
})
