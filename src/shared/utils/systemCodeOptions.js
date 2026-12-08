// 系統代碼（作品 / 活動種類 / 商品種類）在各頁下拉選單的共用規則。
// 後台讀種類清單時一律帶 includeDisabled=true，這樣舊活動 / 商品用到「已停用」的種類時仍顯示得出名稱；
// 但「新增 / 編輯表單」只能選啟用中的，篩選則全部列出（已停用的加註記，方便找舊資料）。
// 停用規則見後端 AdminAPI `Application/SystemCodes/SystemCodeRules.cs`。

export const DISABLED_CODE_SUFFIX = '（已停用）'

export const isDisabledCode = (item) => item?.isDelete === true

export const getEnabledCodes = (items = []) => items.filter((item) => !isDisabledCode(item))

// 表單下拉：啟用中的 + 目前已選的那一筆（即使已停用，編輯舊資料時才不會被清掉或顯示成 #id）。
export const getSelectableCodes = (items = [], selectedId = null) => {
  const selected = Number(selectedId)
  return items.filter((item) => !isDisabledCode(item) || (selected > 0 && Number(item.id) === selected))
}

export const formatCodeOptionLabel = (item) => {
  if (!item) return ''
  const name = item.name || `#${item.id}`
  return isDisabledCode(item) ? `${name}${DISABLED_CODE_SUFFIX}` : name
}
