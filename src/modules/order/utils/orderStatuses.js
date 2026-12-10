export const ORDER_STATUS_OPTIONS = [
  { value: 1, label: '顧客已下單' },
  { value: 2, label: '已寄送訂單確認信' },
  { value: 3, label: '顧客已付款' },
  { value: 4, label: '預購已完成' },
  { value: 5, label: '商品已入庫' },
  { value: 6, label: '已聯絡顧客出貨事項' },
  { value: 7, label: '訂單已完成' },
  { value: 8, label: '訂單已取消' },
]

export const PAYMENT_STATUS_OPTIONS = [
  { value: 1, label: '尚未付款' },
  { value: 2, label: '顧客已回報' },
  { value: 3, label: '款項已收到' },
  { value: 4, label: '退款已完成' },
]

export const ORDER_PRODUCT_STATUS_OPTIONS = [
  { value: 1, label: '尚未出貨' },
  { value: 2, label: '已出貨' },
  { value: 3, label: '缺貨' },
]

export const SHIPPING_PAYMENT_STATUS_OPTIONS = [
  { value: 1, label: '未付款自行運費' },
  { value: 2, label: '已付款自行運費' },
]

const getStatusOptionLabel = (options, value) => {
  const numberValue = Number(value)
  const option = options.find((statusOption) => Number(statusOption.value) === numberValue)
  return option?.label || `#${value || '-'}`
}

const isValidStatus = (options, value) => {
  const numberValue = Number(value)
  return Number.isFinite(numberValue) && options.some((option) => Number(option.value) === numberValue)
}

export const getOrderStatusLabel = (value) => getStatusOptionLabel(ORDER_STATUS_OPTIONS, value)
export const getPaymentStatusLabel = (value) => getStatusOptionLabel(PAYMENT_STATUS_OPTIONS, value)
export const getOrderProductStatusLabel = (value) => getStatusOptionLabel(ORDER_PRODUCT_STATUS_OPTIONS, value)

export const getShippingPaymentStatusLabel = (value) => getStatusOptionLabel(SHIPPING_PAYMENT_STATUS_OPTIONS, value)

// 訂單狀態的顏色分組（只影響顯示，不是業務規則）：一眼分出「要我處理」「等顧客」「已付款」「商品流程中」「已結束」。
// 狀態碼權威在後端 STATUS_CODES.md；新增狀態時要在這裡補分組，沒補到的會落到 ORDER_STATUS_TONES.UNKNOWN。
export const ORDER_STATUS_TONES = {
  TODO: 'todo',
  WAITING: 'waiting',
  PAID: 'paid',
  FULFILLING: 'fulfilling',
  DONE: 'done',
  CANCELED: 'canceled',
  UNKNOWN: 'unknown',
}

const ORDER_STATUS_TONE_BY_VALUE = {
  1: ORDER_STATUS_TONES.TODO, // 顧客已下單：要寄確認信
  2: ORDER_STATUS_TONES.WAITING, // 已寄確認信：等顧客付款
  3: ORDER_STATUS_TONES.PAID,
  4: ORDER_STATUS_TONES.FULFILLING,
  5: ORDER_STATUS_TONES.FULFILLING,
  6: ORDER_STATUS_TONES.FULFILLING,
  7: ORDER_STATUS_TONES.DONE,
  8: ORDER_STATUS_TONES.CANCELED,
}

export const getOrderStatusTone = (value) =>
  ORDER_STATUS_TONE_BY_VALUE[Number(value)] || ORDER_STATUS_TONES.UNKNOWN

// 明細上的進度條：1 顧客已下單 → 7 訂單已完成，共 7 段；8 訂單已取消不在流程內，另外標示。
// 只影響顯示；狀態碼增減時要一起看這裡。
const ORDER_STATUS_CANCELED = 8
export const ORDER_PROGRESS_STEPS = ORDER_STATUS_OPTIONS.filter(
  (option) => option.value !== ORDER_STATUS_CANCELED,
)

export const getOrderProgress = (status) => {
  const value = Number(status)
  const index = ORDER_PROGRESS_STEPS.findIndex((step) => step.value === value)
  return {
    total: ORDER_PROGRESS_STEPS.length,
    current: index >= 0 ? index + 1 : 0,
    isCanceled: value === ORDER_STATUS_CANCELED,
  }
}

// 「待對帳」：已寄確認信（訂單狀態 2）且顧客已回報匯款後五碼（付款狀態 2），等管理員核對入帳。
// 與後端 GET /api/orders?orderStatus=2&paymentStatus=2 同條件（STATUS_CODES.md「待對帳」）。
// 狀態篩選的特殊值：v-model 是 ''（全部）、狀態碼，或這個字串。
export const ORDER_RECONCILE_FILTER = 'reconcile'
const RECONCILE_ORDER_STATUS = 2
const RECONCILE_PAYMENT_STATUS = 2

export const isPendingReconciliation = (order) =>
  Number(order?.orderStatus) === RECONCILE_ORDER_STATUS
  && Number(order?.paymentStatus) === RECONCILE_PAYMENT_STATUS

// 狀態快速篩選套用到單筆訂單：'' = 全部、'reconcile' = 待對帳、其他 = 訂單狀態碼
export const matchesOrderStatusFilter = (order, filter) => {
  if (filter === '' || filter === null || filter === undefined) return true
  if (filter === ORDER_RECONCILE_FILTER) return isPendingReconciliation(order)
  return Number(order?.orderStatus) === Number(filter)
}

// 列表上方的狀態快速篩選：「全部」＋「待對帳」（有符合的訂單才出現）＋目前訂單裡出現過的狀態
// （依狀態碼順序），各自帶筆數。已選取但目前沒有訂單的選項也保留，才取消得掉。
// selected 是 ''、狀態碼（可能是字串）或 ORDER_RECONCILE_FILTER。
export const buildOrderStatusFilterOptions = (orders, selected = '') => {
  const counts = new Map()
  let reconcileCount = 0
  for (const order of orders || []) {
    const value = Number(order?.orderStatus)
    counts.set(value, (counts.get(value) || 0) + 1)
    if (isPendingReconciliation(order)) reconcileCount += 1
  }

  const isReconcileSelected = selected === ORDER_RECONCILE_FILTER
  const selectedValue = selected === '' || selected === null || selected === undefined || isReconcileSelected
    ? null
    : Number(selected)
  const statusOptions = ORDER_STATUS_OPTIONS
    .filter((option) => counts.has(option.value) || option.value === selectedValue)
    .map((option) => ({
      value: option.value,
      label: option.label,
      count: counts.get(option.value) || 0,
      tone: getOrderStatusTone(option.value),
    }))

  const reconcileOptions = reconcileCount > 0 || isReconcileSelected
    ? [{ value: ORDER_RECONCILE_FILTER, label: '待對帳', count: reconcileCount, tone: ORDER_STATUS_TONES.TODO }]
    : []

  return [
    { value: '', label: '全部', count: (orders || []).length, tone: ORDER_STATUS_TONES.UNKNOWN },
    ...reconcileOptions,
    ...statusOptions,
  ]
}

// 訂單進入「預購已完成」（4）之後（含入庫、出貨、完成、取消）就不能再改商品與數量；
// 與後端 OrderItemRules.AreItemsLocked 一致，要改商品必須先把狀態調回 4 之前並存檔。
const ORDER_ITEMS_LOCKED_FROM_STATUS = 4

export const isOrderItemsLocked = (orderStatus) =>
  Number(orderStatus) >= ORDER_ITEMS_LOCKED_FROM_STATUS

// 「訂單已取消」是終點：不能再改回其他狀態（後端回 400「已取消的訂單不能改狀態」），
// 也只有已取消的訂單可以刪除（後端回 400「只有已取消的訂單可以刪除」）。
export const isOrderCanceled = (orderStatus) => Number(orderStatus) === ORDER_STATUS_CANCELED

export const canDeleteOrder = (order) => isOrderCanceled(order?.orderStatus)

export const isValidOrderStatus = (value) => isValidStatus(ORDER_STATUS_OPTIONS, value)
export const isValidPaymentStatus = (value) => isValidStatus(PAYMENT_STATUS_OPTIONS, value)
export const isValidShippingPaymentStatus = (value) => isValidStatus(SHIPPING_PAYMENT_STATUS_OPTIONS, value)
