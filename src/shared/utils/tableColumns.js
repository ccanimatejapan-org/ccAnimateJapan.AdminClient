// 欄位定義可以帶 hidden: true：不在表格顯示，但仍可當排序依據（例如預設依更新時間排序）。
// 被隱藏欄位的內容改在「點名稱開啟的詳細資料抽屜」顯示。
export const getVisibleColumns = (columns) => (columns || []).filter((column) => !column?.hidden)

// 「欄位」選單（ColumnPicker）可以開關的欄位：有標題、不是操作欄、也沒有標 locked: true。
// locked 用在一定要顯示的欄位（名稱 / 編號，點了開詳細資料），以及顯示成文字沒有意義的欄位（例如圖片網址）。
export const isColumnToggleable = (column) =>
  Boolean(column?.key) && Boolean(column?.label) && column.key !== 'actions' && column.locked !== true

export const getToggleableColumns = (columns) => (columns || []).filter(isColumnToggleable)

// 套用使用者自選的欄位顯示：overrides 是 { [欄位 key]: true 顯示 / false 隱藏 }，
// 只影響可開關的欄位；沒有出現在 overrides 的欄位維持定義裡的 hidden。回傳新陣列，不改動原定義。
export const applyColumnVisibility = (columns, overrides) => {
  const safeOverrides = overrides && typeof overrides === 'object' ? overrides : {}
  return (columns || []).map((column) => {
    if (!isColumnToggleable(column)) return column
    const override = safeOverrides[column.key]
    if (typeof override !== 'boolean') return column
    const hidden = !override
    return Boolean(column.hidden) === hidden ? column : { ...column, hidden }
  })
}

// 只留下和預設不同、而且還存在的欄位設定（存進 localStorage 前整理，避免舊欄位 key 一直殘留）
export const normalizeColumnOverrides = (columns, overrides) => {
  const safeOverrides = overrides && typeof overrides === 'object' ? overrides : {}
  const result = {}
  for (const column of getToggleableColumns(columns)) {
    const override = safeOverrides[column.key]
    if (typeof override === 'boolean' && override === Boolean(column.hidden)) {
      result[column.key] = override
    }
  }
  return result
}

// 表格裡沒有專屬樣式的欄位（使用者從「欄位」選單打開的）用這個顯示文字：
// 優先用欄位的 getDisplay，否則用排序用的 getValue；空值顯示「—」。
export const getColumnCellText = (column, item) => {
  const value = column?.getDisplay ? column.getDisplay(item) : column?.getValue?.(item)
  if (value === null || value === undefined) return '—'
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? '—' : value.toLocaleString('zh-TW')
  const text = String(value).trim()
  return text || '—'
}
