// 顧客看到的訂單編號（如 CJ202610230003）；後台自建或較早的訂單沒有編號時，退回內部 id（#265），
// 讓每一張訂單在列表與明細上都有可辨識的名稱。
export const formatOrderNumber = (order) => {
  if (!order) return ''

  const orderNo = String(order.orderNo || '').trim()
  if (orderNo) return orderNo

  return order.id ? `#${order.id}` : ''
}

// 明細面板「發送 LINE 通知」按鈕的 title / aria-label：未綁定 LINE 優先提示，其次是發送中狀態。
export const getLineNotificationActionLabel = (order, sendingLineOrderId = null) => {
  if (!String(order?.memberLineUserId || '').trim()) return '此訂單未綁定顧客 LINE 帳號'
  if (sendingLineOrderId !== null && sendingLineOrderId === order.id) return 'LINE 通知發送中'
  return '發送 LINE 通知'
}
