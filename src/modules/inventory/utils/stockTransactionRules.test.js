import { test } from 'node:test'
import assert from 'node:assert/strict'

import {
  buildStockTransactionUpdatePayload,
  createStockTransactionEditForm,
  describeStockTransaction,
  getStockLimitError,
  getStockTransactionDeleteNote,
  getStockTransactionEditError,
  isStockTransactionEditUnchanged,
} from './stockTransactionRules.js'

const stockIn = { id: 5, inOrOut: true, amount: 10, unitCost: 200, unitPrice: null }
const stockOut = { id: 6, inOrOut: false, amount: 2, unitCost: null, unitPrice: 300 }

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

test('createStockTransactionEditForm uses unit cost for a stock-in and unit price for a stock-out', () => {
  assert.deepEqual(createStockTransactionEditForm(stockIn), { amount: 10, unitValue: 200 })
  assert.deepEqual(createStockTransactionEditForm(stockOut), { amount: 2, unitValue: 300 })
  assert.deepEqual(createStockTransactionEditForm({ inOrOut: true, amount: 1, unitCost: null }), { amount: 1, unitValue: '' })
})

test('getStockTransactionEditError accepts valid stock-in and stock-out edits', () => {
  assert.equal(getStockTransactionEditError(stockIn, { amount: 8, unitValue: 0 }), '')
  assert.equal(getStockTransactionEditError(stockIn, { amount: 100_000, unitValue: 100_000_000 }), '')
  // 出貨的數量欄不能改，表單內容不影響驗證
  assert.equal(getStockTransactionEditError(stockOut, { amount: '', unitValue: 350 }), '')
})

test('getStockTransactionEditError rejects a stock-in quantity that is blank, not a positive integer, or above the limit', () => {
  for (const amount of ['', 0, -1, 1.5]) {
    assert.equal(getStockTransactionEditError(stockIn, { amount, unitValue: 200 }), '數量必須是大於 0 的整數。')
  }
  assert.match(getStockTransactionEditError(stockIn, { amount: 100_001, unitValue: 200 }), /數量不可超過/)
})

test('getStockTransactionEditError names the unit value that is invalid', () => {
  assert.match(getStockTransactionEditError(stockIn, { amount: 5, unitValue: '' }), /單位成本必須/)
  assert.match(getStockTransactionEditError(stockIn, { amount: 5, unitValue: -1 }), /單位成本必須/)
  assert.match(getStockTransactionEditError(stockIn, { amount: 5, unitValue: 100_000_001 }), /單位成本不可超過/)
  assert.match(getStockTransactionEditError(stockOut, { unitValue: 2.5 }), /單位售價必須/)
  assert.match(getStockTransactionEditError(stockOut, { unitValue: 100_000_001 }), /單位售價不可超過/)
})

test('buildStockTransactionUpdatePayload sends amount + cost for a stock-in and only the price for a stock-out', () => {
  assert.deepEqual(buildStockTransactionUpdatePayload(stockIn, { amount: '8', unitValue: '250' }), { amount: 8, unitCost: 250 })
  assert.deepEqual(buildStockTransactionUpdatePayload(stockOut, { amount: 9, unitValue: 350 }), { unitPrice: 350 })
})

test('isStockTransactionEditUnchanged is true only when nothing editable changed', () => {
  assert.equal(isStockTransactionEditUnchanged(stockIn, { amount: 10, unitValue: 200 }), true)
  assert.equal(isStockTransactionEditUnchanged(stockIn, { amount: 9, unitValue: 200 }), false)
  assert.equal(isStockTransactionEditUnchanged(stockIn, { amount: 10, unitValue: 201 }), false)
  assert.equal(isStockTransactionEditUnchanged(stockIn, { amount: '', unitValue: 200 }), false)
  assert.equal(isStockTransactionEditUnchanged(stockOut, { amount: 2, unitValue: 300 }), true)
  assert.equal(isStockTransactionEditUnchanged(stockOut, { amount: 2, unitValue: 301 }), false)
})
