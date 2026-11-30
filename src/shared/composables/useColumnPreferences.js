import { computed, ref, unref } from 'vue'
import { readJsonPreference, removePreference, writeJsonPreference } from '@/shared/utils/preferences'
import {
  applyColumnVisibility,
  getToggleableColumns,
  normalizeColumnOverrides,
} from '@/shared/utils/tableColumns'

// 列表「欄位」自選：使用者勾選要顯示的欄位，記在 localStorage（每個列表一個 storageKey）。
// 只存和預設不同的設定；欄位定義改了（新增 / 移除欄位）也不會壞，沒存過的欄位照定義的 hidden。
// columns 可以是陣列或 ref / computed。回傳的 columns 是套用後的欄位定義，直接交給表格用；
// 排序仍用原本的欄位定義即可（排序不看 hidden）。
export const useColumnPreferences = (storageKey, columnsSource) => {
  const baseColumns = computed(() => unref(columnsSource) || [])
  const overrides = ref(normalizeColumnOverrides(baseColumns.value, readJsonPreference(storageKey, {})))

  const columns = computed(() => applyColumnVisibility(baseColumns.value, overrides.value))

  // 給 ColumnPicker 的清單：{ key, label, visible }
  const columnOptions = computed(() =>
    getToggleableColumns(columns.value).map((column) => ({
      key: column.key,
      label: column.label,
      visible: !column.hidden,
    })),
  )

  const hasCustomColumns = computed(
    () => Object.keys(normalizeColumnOverrides(baseColumns.value, overrides.value)).length > 0,
  )

  const persist = () => {
    const normalized = normalizeColumnOverrides(baseColumns.value, overrides.value)
    overrides.value = normalized
    if (Object.keys(normalized).length) writeJsonPreference(storageKey, normalized)
    else removePreference(storageKey)
  }

  const setColumnVisible = (key, visible) => {
    overrides.value = { ...overrides.value, [key]: Boolean(visible) }
    persist()
  }

  const resetColumns = () => {
    overrides.value = {}
    persist()
  }

  return {
    columns,
    columnOptions,
    hasCustomColumns,
    setColumnVisible,
    resetColumns,
  }
}
