import { formatCurrency } from '@/shared/utils/format'
import { isOrderCanceled, isOrderItemsLocked } from '@/modules/order/utils/orderStatuses'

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

// ---- 優惠券折抵 ----------------------------------------------------------------------------
// 訂單金額由後端算：grandTotal ＝ 商品小計 total − 優惠券折抵 discountAmount ＋ 補運費 shippingFee。
// 取消時退回的券已解除綁定（couponName / memberCouponId 變 null），但 discountAmount 保留供退款對帳。

export const hasOrderDiscount = (order) => Number(order?.discountAmount) > 0

export const getOrderCouponName = (order) => String(order?.couponName || '').trim()

// 明細金額拆解那一行的標籤：有券名顯示「優惠券「95 折券」」，券已退回顯示「優惠券（已退回）」。
export const getOrderDiscountLabel = (order) => {
  const couponName = getOrderCouponName(order)
  return couponName ? `優惠券「${couponName}」` : '優惠券（已退回）'
}

export const formatOrderDiscount = (order) => `−${formatCurrency(order?.discountAmount)}`

// 訂單明細的「本活動點數」：後端 activityPointStatus 是這位會員在這個活動的狀態（不是這張訂單的），
// 同一位會員本活動的每張訂單都顯示一樣。沒發過、沒綁會員為 null → 不顯示這一列。
const ACTIVITY_POINT_STATUS_LABELS = Object.freeze({
  issued: '本活動已發 1 點',
  revoked: '本活動的點數已收回',
  revokedZero: '本活動的點數收回時已用掉，沒有扣回（之後不再發）',
})

export const getActivityPointStatusLabel = (order) => {
  const status = order?.activityPointStatus
  return typeof status === 'string' && Object.hasOwn(ACTIVITY_POINT_STATUS_LABELS, status)
    ? ACTIVITY_POINT_STATUS_LABELS[status]
    : ''
}

// 款項已收到（3）＝顧客已付款；顧客已回報（2）＝顧客說付了但還沒核對。
const PAYMENT_STATUS_REPORTED = 2
const PAYMENT_STATUS_RECEIVED = 3

const getRefundReminder = (order, paymentStatus) => {
  const amount = formatCurrency(order?.grandTotal)
  const status = Number(paymentStatus)
  if (status === PAYMENT_STATUS_RECEIVED) return `顧客已付款，請記得手動退款 ${amount}。`
  if (status === PAYMENT_STATUS_REPORTED) return `顧客已回報匯款，核對入帳後請記得手動退款 ${amount}。`
  return ''
}

// 編輯視窗把狀態改成「訂單已取消」時，依「取消前（開啟視窗時）的訂單狀態」提示券會不會退回。
// 與後端 OrderRepository.UpdateAsync 一致：1～3 取消自動退券（已過期的到期日改成取消日＋20 天），4～7 取消不退。
// 沒用券、沒改成取消、或原本就已取消時回 null。paymentStatus 用視窗目前選的付款狀態（改成退款已完成就不再提醒退款）。
export const getCancelCouponNotice = (originalOrder, nextOrderStatus, paymentStatus) => {
  if (!originalOrder?.memberCouponId) return null
  if (!isOrderCanceled(nextOrderStatus) || isOrderCanceled(originalOrder.orderStatus)) return null

  const couponName = getOrderCouponName(originalOrder) || '優惠券'
  if (isOrderItemsLocked(originalOrder.orderStatus)) {
    return {
      returnsCoupon: false,
      text: `這張訂單已到「預購已完成」之後的階段，取消後「${couponName}」不會退回。`,
    }
  }

  const refund = getRefundReminder(originalOrder, paymentStatus)
  return {
    returnsCoupon: true,
    text: `這張訂單還沒到「預購已完成」，取消後「${couponName}」會自動退回給顧客（已過期的到期日改成取消日＋20 天）。${refund}`,
  }
}
