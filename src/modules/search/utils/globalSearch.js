import { ROUTE_NAMES } from '@/shared/constants/routes'
import { formatOrderNumber } from '@/modules/order/utils/orderDisplay'
import { getOrderStatusLabel } from '@/modules/order/utils/orderStatuses'
import { getCustomerDisplayName, getCustomerStatusLabel } from '@/modules/customer/utils/customerFilters'

// Ctrl K / ⌘K 全域搜尋：同時查訂單（GET /api/orders?keyword=）與顧客（GET /api/customers?keyword=）。
// 比對規則在後端：訂單比對訂購人、訂單編號、LINE 名稱、Email、#id；顧客比對顯示名稱、姓名、Email、電話。
export const SEARCH_RESULT_LIMIT = 6
export const SEARCH_KEYWORD_MAX_LENGTH = 100
export const SEARCH_DEBOUNCE_MS = 250

export const SEARCH_RESULT_TYPES = {
  ORDER: 'order',
  CUSTOMER: 'customer',
}

export const normalizeSearchKeyword = (value) =>
  String(value ?? '').trim().slice(0, SEARCH_KEYWORD_MAX_LENGTH)

// Ctrl+K（Windows）或 ⌘K（Mac）；加了 Alt / Shift 的組合留給瀏覽器或其他功能
export const isGlobalSearchShortcut = (event) =>
  Boolean(event?.ctrlKey || event?.metaKey)
  && !event.altKey
  && !event.shiftKey
  && String(event.key || '').toLowerCase() === 'k'

const toOrderResult = (order) => ({
  key: `order-${order.id}`,
  type: SEARCH_RESULT_TYPES.ORDER,
  title: `${formatOrderNumber(order)}　${order.subscriberName || '（未填姓名）'}`,
  subtitle: [order.memberDisplayName, order.activityName || (order.activityId ? `活動 #${order.activityId}` : '')]
    .filter(Boolean)
    .join(' · '),
  meta: getOrderStatusLabel(order.orderStatus),
  to: {
    name: ROUTE_NAMES.ORDERS,
    query: {
      ...(order.activityId ? { activityId: String(order.activityId) } : {}),
      orderId: String(order.id),
    },
  },
})

const toCustomerResult = (customer) => ({
  key: `customer-${customer.id}`,
  type: SEARCH_RESULT_TYPES.CUSTOMER,
  title: getCustomerDisplayName(customer),
  subtitle: [customer.name && customer.name !== customer.displayName ? customer.name : '', customer.email, customer.phone]
    .filter(Boolean)
    .join(' · '),
  meta: customer.isDelete ? getCustomerStatusLabel(true) : `${Number(customer.orderCount) || 0} 筆訂單`,
  to: { name: ROUTE_NAMES.CUSTOMERS, query: { customerId: String(customer.id) } },
})

// 兩組結果各自分組（訂單在前），每組最多 SEARCH_RESULT_LIMIT 筆；沒有 id 的資料略過
export const buildSearchResultGroups = ({ orders = [], customers = [] } = {}) =>
  [
    {
      type: SEARCH_RESULT_TYPES.ORDER,
      label: '訂單',
      items: (orders || []).filter((order) => order?.id).slice(0, SEARCH_RESULT_LIMIT).map(toOrderResult),
    },
    {
      type: SEARCH_RESULT_TYPES.CUSTOMER,
      label: '顧客',
      items: (customers || []).filter((customer) => customer?.id).slice(0, SEARCH_RESULT_LIMIT).map(toCustomerResult),
    },
  ].filter((group) => group.items.length > 0)

// ↑ ↓ 在所有結果間移動，頭尾相接；沒有結果時回 -1
export const moveActiveIndex = (current, delta, length) => {
  if (!length) return -1
  if (current < 0) return delta > 0 ? 0 : length - 1
  return (current + delta + length) % length
}
