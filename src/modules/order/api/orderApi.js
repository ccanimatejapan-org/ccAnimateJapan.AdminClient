import { apiBlob, httpClient } from '@/shared/api/httpClient'
import { toQueryString } from '@/shared/utils/queryString'

// silent：不觸發全域 loading 遮罩（訂單頁背景取各流程分頁的活動數時使用）
export const listOrderActivities = async ({ tab = 'incomplete', silent = false } = {}) => {
  const query = toQueryString({ tab })
  const response = await httpClient.get(`/api/orders/activities${query}`, silent ? { silent: true } : undefined)
  return response?.data || []
}

// 未處理訂單筆數（OrderStatus = 顧客已下單）。silent：不觸發全域 loading 遮罩，供背景輪詢使用。
export const getNewOrderCount = async () => {
  const response = await httpClient.get('/api/orders/new-count', { silent: true })
  return response?.data?.count ?? 0
}

// 全部未處理訂單（orderStatus 1 = 顧客已下單；訂單頁各活動的未處理徽章用）。
// 後端每頁最多 100 筆，所以逐頁取到最後一頁；最多取 NEW_ORDERS_MAX_PAGES 頁當保險。silent：背景輪詢不顯示全域遮罩。
const NEW_ORDERS_PAGE_SIZE = 100
const NEW_ORDERS_MAX_PAGES = 20
export const listNewOrders = async () => {
  const items = []
  for (let page = 1; page <= NEW_ORDERS_MAX_PAGES; page += 1) {
    const query = toQueryString({ page, pageSize: NEW_ORDERS_PAGE_SIZE, orderStatus: 1 })
    const response = await httpClient.get(`/api/orders${query}`, { silent: true })
    const pageItems = response?.data?.items || []
    items.push(...pageItems)
    const totalPages = Number(response?.data?.totalPages) || 1
    if (pageItems.length < NEW_ORDERS_PAGE_SIZE || page >= totalPages) break
  }
  return items
}

export const listOrderActivityProducts = async (activityId) => {
  const response = await httpClient.get(`/api/orders/activities/${activityId}/products`)
  return response?.data || []
}

export const listOrderProducts = async () => {
  const response = await httpClient.get('/api/orders/products')
  return response?.data || []
}

// 含已停用（isDelete=true），編輯舊訂單時才顯示得出原本的出貨方式；下拉選單用
// shared/utils/systemCodeOptions 過濾（見 useOrderForm 的 selectableDeliveryTypes）。
export const listDeliveryTypes = async () => {
  const response = await httpClient.get('/api/orders/delivery-types?includeDisabled=true')
  return response?.data || []
}

export const createOrder = async (payload) => {
  const response = await httpClient.post('/api/orders', payload)
  return response?.data || null
}

export const updateOrder = async (orderId, payload) => {
  const response = await httpClient.post(`/api/orders/${orderId}/update`, payload)
  return response?.data || null
}

export const deleteOrder = async (orderId) => {
  const response = await httpClient.post(`/api/orders/${orderId}/delete`)
  return response?.data || null
}

// storePickupUrl（活動的 7-11 賣貨便賣場連結）只在批次改為「預購已完成」時由確認視窗帶入；
// undefined 代表不更動，空字串代表清除。
export const bulkUpdateActivityOrderStatus = async (
  activityId,
  orderStatus,
  sourceOrderStatus = null,
  storePickupUrl = undefined,
) => {
  const payload = { orderStatus }
  if (sourceOrderStatus !== null && sourceOrderStatus !== undefined) {
    payload.sourceOrderStatus = sourceOrderStatus
  }
  if (storePickupUrl !== undefined) {
    payload.storePickupUrl = storePickupUrl
  }
  const response = await httpClient.post(
    `/api/orders/activity/${activityId}/bulk-status`,
    payload,
  )
  return response?.data || null
}

// 勾選訂單批次改狀態：orderStatus 只接受 3～7、一次最多 200 筆；已取消的訂單後端會跳過，
// 改為 3（顧客已付款）時同時把付款狀態設為「款項已收到」、補運費未付款改為已付款。
// 回傳 { orderStatus, requestedCount, updatedCount, updatedOrderIds }。
export const bulkUpdateOrderStatus = async (orderIds, orderStatus) => {
  const response = await httpClient.post('/api/orders/bulk-status', { orderIds, orderStatus })
  return response?.data || null
}

// 單獨設定 / 修改 / 清除活動的 7-11 賣貨便賣場連結（null 代表清除）。
export const updateActivityStorePickupUrl = async (activityId, storePickupUrl) => {
  const response = await httpClient.post(`/api/orders/activity/${activityId}/store-pickup-url`, {
    storePickupUrl: storePickupUrl ?? null,
  })
  return response?.data || null
}

// silent：批次寄送時由確認視窗自己顯示進度，不顯示全域 loading 遮罩。
export const sendOrderConfirmationEmail = async (orderId, { silent = false } = {}) => {
  const response = await httpClient.post(`/api/orders/${orderId}/send-confirmation-email`, undefined, { silent })
  return response?.data || null
}

// 透過 LINE Messaging API 推播訂單通知卡片給購買者；不改動訂單狀態。
// silent：批次發送時由確認視窗自己顯示進度與失敗清單，不開全域 loading 遮罩與錯誤彈窗。
export const sendOrderLineNotification = async (orderId, { silent = false } = {}) => {
  const response = await httpClient.post(`/api/orders/${orderId}/send-line-notification`, undefined, { silent })
  return response?.data || null
}

export const listOrdersByActivity = async (
  activityId,
  { page = 1, pageSize = 30, keyword = '', orderStatus = '' } = {},
) => {
  const query = toQueryString({ page, pageSize, keyword, orderStatus })
  const response = await httpClient.get(`/api/orders/activity/${activityId}${query}`)
  return response?.data || {
    page,
    pageSize,
    totalCount: 0,
    totalPages: 0,
    items: [],
  }
}

export const listAllOrdersByActivity = async (activityId) => {
  const pageSize = 100
  let page = 1
  let totalPages = 1
  let totalCount = 0
  const items = []

  do {
    const result = await listOrdersByActivity(activityId, { page, pageSize })
    const pageItems = result.items || []
    items.push(...pageItems)
    totalPages = result.totalPages || 1
    totalCount = result.totalCount || items.length
    page += 1
  } while (page <= totalPages && items.length < totalCount)

  return items
}

// keyword 比對訂購人姓名、訂單編號、LINE 名稱、Email，以及 #123 / 123（訂單 id）。
// silent：全域搜尋邊打邊查時不顯示全域 loading 遮罩。
export const listOrders = async ({ page = 1, pageSize = 30, keyword = '', orderStatus = '', silent = false } = {}) => {
  const query = toQueryString({ page, pageSize, keyword, orderStatus })
  const response = await httpClient.get(`/api/orders${query}`, { silent })
  return response?.data || {
    page,
    pageSize,
    totalCount: 0,
    totalPages: 0,
    items: [],
  }
}

export const listAllOrders = async () => {
  const pageSize = 100
  let page = 1
  let totalPages = 1
  let totalCount = 0
  const items = []

  do {
    const result = await listOrders({ page, pageSize })
    const pageItems = result.items || []
    items.push(...pageItems)
    totalPages = result.totalPages || 1
    totalCount = result.totalCount || items.length
    page += 1
  } while (page <= totalPages && items.length < totalCount)

  return items
}

// silent：明細已經開著、用 ↑ ↓ 切換時不顯示全域 loading 遮罩（明細面板自己變淡表示載入中）
export const getOrderDetail = async (orderId, { silent = false } = {}) => {
  const response = await httpClient.get(`/api/orders/${orderId}`, silent ? { silent: true } : undefined)
  return response?.data || null
}

export const downloadOrderPdf = (orderId) =>
  apiBlob(`/api/orders/${orderId}/pdf`, {
    accept: 'application/pdf',
    expectContentType: 'application/pdf',
    fallbackFileName: `order-${orderId}.pdf`,
  })
