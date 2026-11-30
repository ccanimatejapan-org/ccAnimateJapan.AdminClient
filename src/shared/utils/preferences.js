// 使用者介面偏好（例如側欄是否收合）存在 localStorage。
// 無痕視窗、被封鎖的儲存空間等情況下存取會丟錯，一律吞掉並回傳預設值，畫面照常運作。
const getDefaultStorage = () => (typeof window === 'undefined' ? null : window.localStorage)

export const readBooleanPreference = (key, fallback = false, storage = getDefaultStorage()) => {
  try {
    const value = storage?.getItem(key)
    if (value === 'true') return true
    if (value === 'false') return false
    return fallback
  } catch {
    return fallback
  }
}

export const writeBooleanPreference = (key, value, storage = getDefaultStorage()) => {
  try {
    storage?.setItem(key, value ? 'true' : 'false')
  } catch {
    // 寫不進去只會讓偏好下次不被記住，不影響操作。
  }
}

// 物件型偏好（例如各列表自選顯示的欄位）。沒存過、格式壞掉、存取被擋都回傳 fallback。
export const readJsonPreference = (key, fallback = null, storage = getDefaultStorage()) => {
  try {
    const raw = storage?.getItem(key)
    if (raw === null || raw === undefined || raw === '') return fallback
    const value = JSON.parse(raw)
    return value === null || value === undefined ? fallback : value
  } catch {
    return fallback
  }
}

export const writeJsonPreference = (key, value, storage = getDefaultStorage()) => {
  try {
    storage?.setItem(key, JSON.stringify(value))
  } catch {
    // 同上：寫不進去只是不會被記住。
  }
}

export const removePreference = (key, storage = getDefaultStorage()) => {
  try {
    storage?.removeItem(key)
  } catch {
    // 同上。
  }
}
