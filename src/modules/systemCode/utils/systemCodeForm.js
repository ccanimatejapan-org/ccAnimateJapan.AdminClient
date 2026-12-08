// 系統代碼的名稱規則與列表篩選。名稱規則是後端 AdminAPI `Application/SystemCodes/SystemCodeRules.cs` 的鏡像
// （後端仍會再驗證一次，這裡只是讓使用者在送出前就看到原因）：
// - 去前後空白後不可空白、不可超過 100 字。
// - 同一種代碼內名稱不可重複（不分大小寫），已停用的也算；要用回已停用的名稱請「重新啟用」那一筆。
// - 只改大小寫（同一筆）不算重複。

export const SYSTEM_CODE_NAME_MAX_LENGTH = 100

export const SYSTEM_CODE_STATUS_FILTERS = [
  { key: 'all', label: '全部' },
  { key: 'enabled', label: '啟用中' },
  { key: 'disabled', label: '已停用' },
]

const normalizeName = (value) => String(value ?? '').trim()
const foldName = (value) => normalizeName(value).toLowerCase()

// API → 畫面用的資料（後端 SystemCodeResponse）。
export const mapSystemCodeFromApi = (item = {}) => ({
  id: Number(item.id),
  name: item.name || '',
  imageUrl: item.imageUrl || '',
  isEnabled: item.isEnabled !== false,
  activityCount: Number(item.activityCount) || 0,
  productCount: Number(item.productCount) || 0,
  wishPoolCount: Number(item.wishPoolCount) || 0,
  orderCount: Number(item.orderCount) || 0,
  addressCount: Number(item.addressCount) || 0,
  // 只有出貨方式有地址類型（1 賣貨便 / 2 面交 / 3 宅配地址），其他種類為 null。
  addressKind: item.addressKind == null ? null : Number(item.addressKind),
})

// 回傳錯誤訊息；通過時回傳空字串。editingId 為 null 表示新增。
export const validateSystemCodeName = (name, items = [], editingId = null) => {
  const trimmed = normalizeName(name)
  if (!trimmed) return '請輸入名稱。'
  if (trimmed.length > SYSTEM_CODE_NAME_MAX_LENGTH) return `名稱不可超過 ${SYSTEM_CODE_NAME_MAX_LENGTH} 個字。`

  const isEditing = editingId != null
  const current = isEditing ? items.find((item) => Number(item.id) === Number(editingId)) : null
  if (current && foldName(current.name) === foldName(trimmed)) return ''

  const duplicate = items.find(
    (item) => (!isEditing || Number(item.id) !== Number(editingId)) && foldName(item.name) === foldName(trimmed),
  )
  if (!duplicate) return ''

  return duplicate.isEnabled === false
    ? `「${trimmed}」是已停用的項目，請改用「重新啟用」。`
    : `「${trimmed}」已經存在。`
}

export const isSystemCodeNameChanged = (name, original) => normalizeName(name) !== normalizeName(original)

// 列表篩選：名稱關鍵字（不分大小寫）+ 狀態（all / enabled / disabled）。
export const filterSystemCodes = (items = [], { keyword = '', status = 'all' } = {}) => {
  const folded = foldName(keyword)

  return items.filter((item) => {
    if (status === 'enabled' && !item.isEnabled) return false
    if (status === 'disabled' && item.isEnabled) return false
    return !folded || foldName(item.name).includes(folded)
  })
}

export const countEnabledSystemCodes = (items = []) => items.filter((item) => item.isEnabled).length

// 「至少保留一個啟用中」的種類（出貨方式）：最後一個啟用中的列開關鎖住。items 要傳整份清單，不是篩選後的。
export const isLastEnabledLocked = (kind, item, items = []) =>
  Boolean(kind?.keepOneEnabled) && Boolean(item?.isEnabled) && countEnabledSystemCodes(items) <= 1
