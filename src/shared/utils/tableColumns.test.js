import assert from 'node:assert/strict'
import test from 'node:test'
import {
  applyColumnVisibility,
  getColumnCellText,
  getToggleableColumns,
  getVisibleColumns,
  normalizeColumnOverrides,
} from './tableColumns.js'

test('getVisibleColumns drops hidden columns and keeps the order', () => {
  const columns = [{ key: 'a' }, { key: 'b', hidden: true }, { key: 'c', hidden: false }]

  assert.deepEqual(
    getVisibleColumns(columns).map((column) => column.key),
    ['a', 'c'],
  )
  assert.deepEqual(getVisibleColumns(undefined), [])
})

const sampleColumns = [
  { key: 'name', label: '名稱', locked: true },
  { key: 'price', label: '售價' },
  { key: 'info', label: '備註', hidden: true },
  { key: 'imageUrl', label: '圖片', hidden: true, locked: true },
  { key: 'actions', label: '操作' },
]

test('getToggleableColumns skips locked columns and the actions column', () => {
  assert.deepEqual(getToggleableColumns(sampleColumns).map((column) => column.key), ['price', 'info'])
  assert.deepEqual(getToggleableColumns(null), [])
})

test('applyColumnVisibility shows / hides toggleable columns and ignores the rest', () => {
  const applied = applyColumnVisibility(sampleColumns, {
    price: false,
    info: true,
    name: false,
    imageUrl: true,
    actions: false,
    unknown: true,
  })

  assert.deepEqual(getVisibleColumns(applied).map((column) => column.key), ['name', 'info', 'actions'])
  // 原定義不被改動
  assert.equal(sampleColumns[2].hidden, true)
  assert.equal(sampleColumns[1].hidden, undefined)
})

test('applyColumnVisibility keeps the defaults for missing or invalid overrides', () => {
  assert.deepEqual(applyColumnVisibility(sampleColumns, null), sampleColumns)
  assert.deepEqual(applyColumnVisibility(sampleColumns, { price: 'no', info: 1 }), sampleColumns)
  assert.deepEqual(applyColumnVisibility(undefined, {}), [])
})

test('normalizeColumnOverrides keeps only settings that differ from the defaults', () => {
  assert.deepEqual(
    normalizeColumnOverrides(sampleColumns, {
      price: true, // 預設就顯示 → 不用存
      info: true, // 預設隱藏 → 要存
      name: false, // locked → 不存
      gone: true, // 欄位已不存在 → 不存
    }),
    { info: true },
  )
  assert.deepEqual(normalizeColumnOverrides(sampleColumns, { price: false }), { price: false })
  assert.deepEqual(normalizeColumnOverrides(sampleColumns, 'bad'), {})
})

test('getColumnCellText prefers getDisplay, falls back to getValue, and shows a dash for empty values', () => {
  const item = { a: 'x', empty: '  ', n: 0 }

  assert.equal(getColumnCellText({ getDisplay: () => '顯示', getValue: () => 'v' }, item), '顯示')
  assert.equal(getColumnCellText({ getValue: (row) => row.a }, item), 'x')
  assert.equal(getColumnCellText({ getValue: (row) => row.n }, item), '0')
  assert.equal(getColumnCellText({ getValue: (row) => row.empty }, item), '—')
  assert.equal(getColumnCellText({ getValue: () => null }, item), '—')
  assert.equal(getColumnCellText({}, item), '—')
  assert.equal(getColumnCellText({ getValue: () => new Date('invalid') }, item), '—')
})
