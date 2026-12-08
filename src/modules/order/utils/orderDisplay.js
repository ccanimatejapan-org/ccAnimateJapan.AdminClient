// 顧客看到的訂單編號（如 CJ202610230003）；後台自建或較早的訂單沒有編號時，退回內部 id（#265），
// 讓每一張訂單在列表與明細上都有可辨識的名稱。
export const formatOrderNumber = (order) => {
  if (!order) return ''

  const orderNo = String(order.orderNo || '').trim()
  if (orderNo) return orderNo

  return order.id ? `#${order.id}` : ''
}

// 可以發 LINE 通知的訂單狀態（與後端 OrderLineNotificationRules.CanSend 一致，改一邊要一起改）：
// 1 顧客已下單、2 已寄送訂單確認信 → 訂單確認卡片；6 已聯絡顧客出貨事項 → 到貨／出貨通知卡片。
// 3～5、7、8 不能發，LINE 按鈕不顯示、批次發送也會略過。
const LINE_NOTIFICATION_STATUSES = new Set([1, 2, 6])

export const isLineNotificationStatus = (order) => LINE_NOTIFICATION_STATUSES.has(Number(order?.orderStatus))

// 訂單狀態 6（已聯絡顧客出貨事項）時，後端發送的是「到貨／出貨通知」卡片，1、2 發送「訂單確認」卡片。
export const isArrivalLineNotificationStage = (order) => Number(order?.orderStatus) === 6

// 明細面板「發送 LINE 通知」按鈕的 title / aria-label：未綁定 LINE 優先提示，其次是發送中狀態，
// 最後依訂單狀態區分訂單確認通知與到貨／出貨通知。
export const getLineNotificationActionLabel = (order, sendingLineOrderId = null) => {
  if (!String(order?.memberLineUserId || '').trim()) return '此訂單未綁定顧客 LINE 帳號'
  if (sendingLineOrderId !== null && sendingLineOrderId === order.id) return 'LINE 通知發送中'
  if (isArrivalLineNotificationStage(order)) return '發送 LINE 到貨／出貨通知'
  return '發送 LINE 通知'
}

// 活動 7-11 賣貨便賣場連結：選填（空白視為清除），有填時必須是 http:// 或 https:// 網址。
export const isValidStorePickupUrl = (value) => {
  const trimmed = String(value ?? '').trim()
  if (!trimmed) return true

  try {
    const url = new URL(trimmed)
    return url.protocol === 'http:' || url.protocol === 'https:'
  } catch {
    return false
  }
}
