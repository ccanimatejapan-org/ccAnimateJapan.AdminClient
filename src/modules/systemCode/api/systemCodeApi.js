import { httpClient } from '@/shared/api/httpClient'

// httpClient attaches the admin token and unwraps the response envelope automatically,
// so these functions add no auth headers. List endpoints return the `data` payload;
// mutation endpoints return the full envelope (callers read `response?.data`).
//
// `kind` 是後端 SystemCodesController 的白名單路由字串：animate-types / activity-types / product-types /
// delivery-types（見 utils/systemCodeKinds.js）。出貨方式不能新增、地址類型唯讀，最後一個啟用中的不能停用（後端會擋）。

// 系統代碼管理頁用：含已停用、含使用數（活動 / 商品 / 許願 / 訂單 / 會員地址），出貨方式另有 addressKind。
export const listSystemCodes = async (kind) => {
  const response = await httpClient.get(`/api/system-codes/${kind}`)
  return response?.data || []
}

// 活動種類、商品種類的新增 / 改名，出貨方式的改名（只有名稱，JSON）。作品含圖片，走下面的 multipart 端點。
export const createSystemCode = (kind, name) => httpClient.post(`/api/system-codes/${kind}`, { name })

export const updateSystemCode = (kind, id, name) =>
  httpClient.post(`/api/system-codes/${kind}/${id}/update`, { name })

export const setSystemCodeEnabled = (kind, id, enabled) =>
  httpClient.post(`/api/system-codes/${kind}/${id}/${enabled ? 'enable' : 'disable'}`)

// 作品清單（活動頁的下拉 / 篩選 / 名稱對照用）：含已停用，表單再用 shared/utils/systemCodeOptions 過濾。
export const listAnimateTypes = async () => {
  const response = await httpClient.get('/api/activities/animate-types?includeDisabled=true')
  return response?.data || []
}

// 作品新增 / 編輯（Name、Id、imageFile 或沿用的 ImageUrl）。
export const createAnimateType = (formData) => httpClient.post('/api/activities/animate-types', formData)

export const updateAnimateType = (formData) => httpClient.post('/api/activities/animate-types/update', formData)
