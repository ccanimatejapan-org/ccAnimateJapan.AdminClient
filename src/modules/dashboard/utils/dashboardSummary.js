import { ROUTE_NAMES } from '@/shared/constants/routes'
import { ActivityEnum, toActivityPreOrderText, toActivityStatusText } from '@/modules/activity/utils/activityMapper'

// 首頁「今日待辦」與側欄徽章的資料整理（GET /api/dashboard/summary）。
// 數字的規則都在後端 DashboardRepository（與訂單 / 庫存 / 賣貨便規則一致），前端只負責整理與導向。

const toCount = (value) => {
  const number = Number(value)
  return Number.isFinite(number) && number > 0 ? Math.floor(number) : 0
}

const toValidDate = (value) => {
  if (!value) return null
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? null : date
}

const pad = (value) => String(value).padStart(2, '0')

export const EMPTY_DASHBOARD_SUMMARY = Object.freeze({
  newOrderCount: 0,
  awaitingPaymentOrderCount: 0,
  outOfStockProductCount: 0,
  pendingWishCount: 0,
  activities: [],
  arrivalActivities: [],
  recentOrders: [],
})

// 訂單狀態 1＝顧客已下單（未處理）；與後端 OrderStatusCodes.CustomerOrdered 相同
const ORDER_STATUS_CUSTOMER_ORDERED = 1

const normalizeRecentOrder = (order) => {
  const orderStatus = Number(order.orderStatus) || 0
  return {
    id: Number(order.id),
    orderNo: String(order.orderNo || '').trim(),
    activityId: Number(order.activityId) > 0 ? Number(order.activityId) : null,
    activityName: String(order.activityName || '').trim(),
    subscriberName: String(order.subscriberName || '').trim(),
    orderStatus,
    isUnprocessed: orderStatus === ORDER_STATUS_CUSTOMER_ORDERED,
    grandTotal: Number(order.grandTotal) || 0,
    createdAt: toValidDate(order.createdAt) ? order.createdAt : null,
  }
}

const normalizeArrivalActivity = (activity) => ({
  activityId: Number(activity.activityId),
  activityName: String(activity.activityName || '').trim() || `#${activity.activityId}`,
  isPreOrder: Boolean(activity.isPreOrder),
  officialShippingStartTime: toValidDate(activity.officialShippingStartTime) ? activity.officialShippingStartTime : null,
  officialShippingEndTime: toValidDate(activity.officialShippingEndTime) ? activity.officialShippingEndTime : null,
  validOrderCount: toCount(activity.validOrderCount),
  notStockedOrderCount: toCount(activity.notStockedOrderCount),
})

export const normalizeDashboardSummary = (data) => ({
  newOrderCount: toCount(data?.newOrderCount),
  awaitingPaymentOrderCount: toCount(data?.awaitingPaymentOrderCount),
  outOfStockProductCount: toCount(data?.outOfStockProductCount),
  pendingWishCount: toCount(data?.pendingWishCount),
  activities: (Array.isArray(data?.activities) ? data.activities : [])
    .filter((activity) => Number(activity?.activityId) > 0)
    .map((activity) => ({
      activityId: Number(activity.activityId),
      activityName: String(activity.activityName || '').trim() || `#${activity.activityId}`,
      activityStatus: Number(activity.activityStatus) || 0,
      activeEndTime: toValidDate(activity.activeEndTime) ? activity.activeEndTime : null,
      isPreOrder: Boolean(activity.isPreOrder),
      newOrderCount: toCount(activity.newOrderCount),
      awaitingPaymentOrderCount: toCount(activity.awaitingPaymentOrderCount),
      outOfStockProductCount: toCount(activity.outOfStockProductCount),
      needsStorePickupUrl: Boolean(activity.needsStorePickupUrl),
    })),
  // 今天在官方出貨期間內、有有效訂單的活動（後端已排好：出貨期間結束日由近到遠）
  arrivalActivities: (Array.isArray(data?.arrivalActivities) ? data.arrivalActivities : [])
    .filter((activity) => Number(activity?.activityId) > 0)
    .map(normalizeArrivalActivity),
  // 兩週內的訂單＋全部未處理訂單（後端已排好：未處理在前，其餘下單時間由新到舊）
  recentOrders: (Array.isArray(data?.recentOrders) ? data.recentOrders : [])
    .filter((order) => Number(order?.id) > 0)
    .map(normalizeRecentOrder),
})

// 首頁訂單列點下去：到訂單頁並直接打開那筆明細
export const recentOrderRoute = (order) => ({
  name: ROUTE_NAMES.ORDERS,
  query: {
    ...(order.activityId ? { activityId: String(order.activityId) } : {}),
    orderId: String(order.id),
  },
})

const ordersRoute = (activityId) => ({ name: ROUTE_NAMES.ORDERS, query: { activityId: String(activityId) } })
const inventoryRoute = (activityId) => ({ name: ROUTE_NAMES.INVENTORY, query: { activityId: String(activityId) } })

// 首頁上方的總數卡片（0 也顯示，讓人知道「沒有待辦」）；accent 為卡片上緣色（訂單橘 / 提醒褐 / 庫存綠 / 許願池藍）
export const buildDashboardTotals = (summary) => [
  {
    key: 'newOrders',
    label: '未處理訂單',
    count: summary.newOrderCount,
    accent: '#c48445',
    to: { name: ROUTE_NAMES.ORDERS },
  },
  {
    key: 'awaitingPayment',
    label: '待確認付款',
    count: summary.awaitingPaymentOrderCount,
    accent: '#9a5b12',
    to: { name: ROUTE_NAMES.ORDERS },
  },
  {
    key: 'outOfStock',
    label: '現貨缺貨',
    count: summary.outOfStockProductCount,
    accent: '#277867',
    to: { name: ROUTE_NAMES.INVENTORY },
  },
  {
    key: 'pendingWishes',
    label: '許願池待回覆',
    count: summary.pendingWishCount,
    accent: '#2f6f8f',
    to: { name: ROUTE_NAMES.WISH_POOLS },
  },
]

// 單一活動的待辦項目（只列有事要做的），每項帶要前往的頁面
export const buildActivityTodoItems = (activity) => {
  const items = []
  if (activity.newOrderCount > 0) {
    items.push({ key: 'newOrders', label: `${activity.newOrderCount} 筆新訂單`, tone: 'orders', to: ordersRoute(activity.activityId) })
  }
  if (activity.awaitingPaymentOrderCount > 0) {
    items.push({
      key: 'awaitingPayment',
      label: `${activity.awaitingPaymentOrderCount} 筆待付款`,
      tone: 'waiting',
      to: ordersRoute(activity.activityId),
    })
  }
  if (activity.outOfStockProductCount > 0) {
    items.push({
      key: 'outOfStock',
      label: `${activity.outOfStockProductCount} 項缺貨`,
      tone: 'inventory',
      to: inventoryRoute(activity.activityId),
    })
  }
  if (activity.needsStorePickupUrl) {
    items.push({ key: 'storePickupUrl', label: '未設定賣貨便連結', tone: 'warning', to: ordersRoute(activity.activityId) })
  }
  return items
}

// 每列右邊的主要動作（一列只放一個）：先處理會卡住顧客的事——新訂單要寄確認信、
// 賣貨便連結沒設 LINE 到貨通知發不出去，其次才是補貨與追付款。
export const buildActivityPrimaryAction = (activity) => {
  if (activity.newOrderCount > 0) return { label: '寄確認信', to: ordersRoute(activity.activityId) }
  if (activity.needsStorePickupUrl) return { label: '設定連結', to: ordersRoute(activity.activityId) }
  if (activity.outOfStockProductCount > 0) return { label: '去進貨', to: inventoryRoute(activity.activityId) }
  if (activity.awaitingPaymentOrderCount > 0) return { label: '看待付款', to: ordersRoute(activity.activityId) }
  return null
}

// 活動名稱下方的說明：「預購 · 已結束 11/28」「現貨 · 活動開始 · 12/02 20:00 截止」
export const describeActivityMeta = (activity) => {
  const parts = [toActivityPreOrderText(activity.isPreOrder)]
  const endDate = toValidDate(activity.activeEndTime)
  const monthDay = endDate ? `${pad(endDate.getMonth() + 1)}/${pad(endDate.getDate())}` : ''

  if (Number(activity.activityStatus) === ActivityEnum.Ended) {
    parts.push(monthDay ? `已結束 ${monthDay}` : '已結束')
  } else {
    parts.push(toActivityStatusText(activity.activityStatus))
    if (endDate) parts.push(`${monthDay} ${pad(endDate.getHours())}:${pad(endDate.getMinutes())} 截止`)
  }
  return parts.filter(Boolean).join(' · ')
}

// 到貨期間活動的數字標籤：有效訂單數一定有；還沒改成「商品已入庫」的才另外標出來
export const buildArrivalActivityChips = (activity) => {
  const chips = [{ key: 'validOrders', label: `${activity.validOrderCount} 筆有效訂單`, tone: 'orders' }]
  if (activity.notStockedOrderCount > 0) {
    chips.push({ key: 'notStocked', label: `${activity.notStockedOrderCount} 筆待入庫`, tone: 'inventory' })
  }
  return chips
}

export const arrivalActivityOrdersRoute = (activity) => ordersRoute(activity.activityId)

// 官方出貨期間：「12/01 – 12/15」；同一天只顯示一次
const formatMonthDay = (date) => `${pad(date.getMonth() + 1)}/${pad(date.getDate())}`
export const formatShippingPeriod = (activity) => {
  const start = toValidDate(activity.officialShippingStartTime)
  const end = toValidDate(activity.officialShippingEndTime)
  if (!start && !end) return ''
  if (!start || !end) return formatMonthDay(start || end)
  const startText = formatMonthDay(start)
  const endText = formatMonthDay(end)
  return startText === endText ? startText : `${startText} – ${endText}`
}

// 首頁標題旁的日期：「2026/11/30（一）」
const WEEKDAY_LABELS = ['日', '一', '二', '三', '四', '五', '六']
export const formatDashboardDate = (date = new Date()) =>
  `${date.getFullYear()}/${pad(date.getMonth() + 1)}/${pad(date.getDate())}（${WEEKDAY_LABELS[date.getDay()]}）`
