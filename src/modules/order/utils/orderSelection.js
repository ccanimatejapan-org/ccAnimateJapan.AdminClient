import { ORDER_STATUS_OPTIONS } from '@/modules/order/utils/orderStatuses'
import { isArrivalLineNotificationStage, isLineNotificationStatus } from '@/modules/order/utils/orderDisplay'

// 訂單列表勾選後的批次操作（純函式，方便測試）。
// 規則與後端一致：
// - 批次改狀態 POST /api/orders/bulk-status 只接受 3（顧客已付款）～ 7（訂單已完成），一次最多 200 筆；
//   已取消（8）的訂單一律跳過，不提供批次取消。改為 3 時後端同時把付款狀態設為「款項已收到」、補運費未付款改為已付款。
// - 確認信只能寄給狀態 1、2 的訂單（後端 MarkConfirmationEmailSentAsync 的守衛），其他狀態會被擋下。
// - LINE 通知只能發給狀態 1、2、6 且已綁定 LINE（列表的 hasLineAccount）的訂單（後端
//   OrderLineNotificationRules.CanSend，其他狀態回 409）；狀態 6 發到貨 / 出貨聯絡卡片，1、2 發訂單確認卡片，不改訂單狀態。
export const MAX_BULK_ORDER_COUNT = 200

const ORDER_STATUS_CUSTOMER_PAID = 3
const ORDER_STATUS_COMPLETED = 7
const ORDER_STATUS_CANCELED = 8
const CONFIRMATION_EMAIL_STATUSES = new Set([1, 2])

export const BULK_SELECTION_STATUS_OPTIONS = ORDER_STATUS_OPTIONS.filter(
  (option) => option.value >= ORDER_STATUS_CUSTOMER_PAID && option.value <= ORDER_STATUS_COMPLETED,
)

export const isBulkSelectionStatus = (value) =>
  BULK_SELECTION_STATUS_OPTIONS.some((option) => option.value === Number(value))

export const isCanceledOrder = (order) => Number(order?.orderStatus) === ORDER_STATUS_CANCELED

export const canSendConfirmationEmail = (order) =>
  CONFIRMATION_EMAIL_STATUSES.has(Number(order?.orderStatus))

export const canSendLineNotification = (order) => order?.hasLineAccount === true && isLineNotificationStatus(order)

// 與後端同規則：狀態 6（已聯絡顧客出貨事項）發到貨卡片
export const isLineArrivalCard = isArrivalLineNotificationStage

const toIdKey = (id) => Number(id)

// 勾選 / 取消勾選一筆，回傳新陣列（不改原陣列）
export const toggleSelectedId = (selectedIds, id) => {
  const key = toIdKey(id)
  return selectedIds.some((selectedId) => toIdKey(selectedId) === key)
    ? selectedIds.filter((selectedId) => toIdKey(selectedId) !== key)
    : [...selectedIds, key]
}

// 表頭勾選框的狀態：目前這一頁全選 / 部分 / 沒有
export const getPageSelectionState = (pageOrders, selectedIds) => {
  const selected = new Set(selectedIds.map(toIdKey))
  const pageIds = (pageOrders || []).map((order) => toIdKey(order.id))
  const selectedOnPage = pageIds.filter((id) => selected.has(id)).length
  return {
    checked: pageIds.length > 0 && selectedOnPage === pageIds.length,
    indeterminate: selectedOnPage > 0 && selectedOnPage < pageIds.length,
  }
}

// 表頭勾選框：整頁加入或整頁移出選取（其他頁的選取保留）
export const setPageSelection = (selectedIds, pageOrders, checked) => {
  const pageIds = (pageOrders || []).map((order) => toIdKey(order.id))
  if (!checked) {
    const pageIdSet = new Set(pageIds)
    return selectedIds.filter((id) => !pageIdSet.has(toIdKey(id)))
  }
  const selected = new Set(selectedIds.map(toIdKey))
  return [...selectedIds, ...pageIds.filter((id) => !selected.has(id))]
}

// 篩選 / 重新載入後，只保留仍在清單裡的選取（看不到的訂單不該被批次改到）
export const pruneSelectedIds = (selectedIds, orders) => {
  const available = new Set((orders || []).map((order) => toIdKey(order.id)))
  return selectedIds.filter((id) => available.has(toIdKey(id)))
}

// 批次改狀態：已取消的不送出（後端也會跳過），回傳要送的 id 與跳過的筆數
export const planBulkStatusChange = (selectedOrders) => {
  const orders = selectedOrders || []
  const orderIds = orders.filter((order) => !isCanceledOrder(order)).map((order) => toIdKey(order.id))
  return {
    orderIds,
    canceledCount: orders.length - orderIds.length,
  }
}

// 批次寄確認信：只寄狀態 1、2 的訂單
export const planBulkConfirmationEmail = (selectedOrders) => {
  const orders = selectedOrders || []
  const orderIds = orders.filter(canSendConfirmationEmail).map((order) => toIdKey(order.id))
  return {
    orderIds,
    skippedCount: orders.length - orderIds.length,
  }
}

// 批次發 LINE：只發狀態 1、2、6 且已綁定 LINE 的訂單；arrivalCount = 其中會收到到貨卡片（狀態 6）的筆數；
// statusSkippedCount = 狀態不能發（3～5、7、已取消）的筆數；noLineCount = 狀態可以發但未綁定 LINE 的筆數
export const planBulkLineNotification = (selectedOrders) => {
  const orders = selectedOrders || []
  const sendable = orders.filter(canSendLineNotification)
  const statusSkippedCount = orders.filter((order) => !isLineNotificationStatus(order)).length
  return {
    orderIds: sendable.map((order) => toIdKey(order.id)),
    arrivalCount: sendable.filter(isLineArrivalCard).length,
    noLineCount: orders.length - sendable.length - statusSkippedCount,
    statusSkippedCount,
  }
}

// 批次改狀態結果訊息。requested = 實際送出的筆數；skippedCanceled = 前端先排除的已取消筆數
export const describeBulkStatusResult = ({ label, requestedCount, updatedCount, skippedCanceled = 0 }) => {
  const unchanged = Math.max(0, Number(requestedCount || 0) - Number(updatedCount || 0))
  const parts = [`已將 ${Number(updatedCount || 0)} 筆訂單改為「${label}」`]
  if (unchanged > 0) parts.push(`${unchanged} 筆原本就是這個狀態或已取消，未變動`)
  if (skippedCanceled > 0) parts.push(`${skippedCanceled} 筆已取消，已略過`)
  return parts.join('；')
}

// 批次寄確認信結果訊息
export const describeBulkEmailResult = ({ sentCount, failures = [], skippedCount = 0 }) => {
  const parts = [`已寄出 ${sentCount} 封確認信`]
  if (failures.length > 0) parts.push(`${failures.length} 筆寄送失敗`)
  if (skippedCount > 0) parts.push(`${skippedCount} 筆狀態不是「顧客已下單 / 已寄送訂單確認信」，已略過`)
  return parts.join('；')
}

// 批次發 LINE 結果訊息
export const describeBulkLineResult = ({ sentCount, failures = [], noLineCount = 0, statusSkippedCount = 0 }) => {
  const parts = [`已發送 ${sentCount} 則 LINE 通知`]
  if (failures.length > 0) parts.push(`${failures.length} 筆發送失敗`)
  if (noLineCount > 0) parts.push(`${noLineCount} 筆未綁定 LINE，已略過`)
  if (statusSkippedCount > 0) parts.push(`${statusSkippedCount} 筆狀態不能發送 LINE，已略過`)
  return parts.join('；')
}

// 批次逐筆送出後的失敗明細：最多列 5 筆，避免訊息太長；用顧客看得到的訂單編號
export const describeBulkFailures = (failures, labelById, verb) => {
  if (!failures?.length) return ''
  const listed = failures
    .slice(0, 5)
    .map((failure) => `${labelById.get(failure.orderId) || `#${failure.orderId}`}（${failure.message}）`)
    .join('、')
  return `${verb}失敗：${listed}${failures.length > 5 ? ` 等 ${failures.length} 筆` : ''}`
}
