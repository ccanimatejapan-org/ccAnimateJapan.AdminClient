import { computed, ref, watch } from 'vue'
import { bulkUpdateOrderStatus, sendOrderConfirmationEmail, sendOrderLineNotification } from '@/modules/order/api/orderApi'
import { formatOrderNumber } from '@/modules/order/utils/orderDisplay'
import { getOrderStatusLabel } from '@/modules/order/utils/orderStatuses'
import {
  MAX_BULK_ORDER_COUNT,
  describeBulkEmailResult,
  describeBulkFailures,
  describeBulkLineResult,
  describeBulkStatusResult,
  getPageSelectionState,
  isBulkSelectionStatus,
  planBulkConfirmationEmail,
  planBulkLineNotification,
  planBulkStatusChange,
  pruneSelectedIds,
  setPageSelection,
  toggleSelectedId,
} from '@/modules/order/utils/orderSelection'

export const ORDER_BULK_ACTIONS = {
  STATUS: 'status',
  EMAIL: 'email',
  LINE: 'line',
}

// 訂單列表的勾選與批次操作（改狀態 3～7、寄確認信、發 LINE 通知）。
// - visibleOrders：目前篩選後的完整清單（跨表格分頁）；選取只會留在這份清單裡，篩選掉的會自動取消勾選。
// - pageOrders：目前表格這一頁，表頭勾選框只作用在這一頁。
// - 完成後一律走 refreshAfterChange（訂單頁的 refreshOrderPage），再清空選取。
export const useOrderBulkSelection = ({
  visibleOrders,
  pageOrders,
  errorMessage,
  statusMessage,
  refreshAfterChange,
}) => {
  const selectedOrderIds = ref([])
  const bulkAction = ref(null)
  const isBulkSubmitting = ref(false)
  const sendProgress = ref({ done: 0, total: 0 })

  const selectedIdSet = computed(() => new Set(selectedOrderIds.value.map(Number)))
  const selectedOrders = computed(() =>
    (visibleOrders.value || []).filter((order) => selectedIdSet.value.has(Number(order.id))),
  )
  const selectedCount = computed(() => selectedOrders.value.length)
  const isOverSelectionLimit = computed(() => selectedCount.value > MAX_BULK_ORDER_COUNT)
  const pageSelectionState = computed(() => getPageSelectionState(pageOrders.value, selectedOrderIds.value))

  const statusPlan = computed(() => planBulkStatusChange(selectedOrders.value))
  const emailPlan = computed(() => planBulkConfirmationEmail(selectedOrders.value))
  const linePlan = computed(() => planBulkLineNotification(selectedOrders.value))

  const isOrderSelected = (orderId) => selectedIdSet.value.has(Number(orderId))
  const toggleOrderSelection = (orderId) => {
    selectedOrderIds.value = toggleSelectedId(selectedOrderIds.value, orderId)
  }
  const togglePageSelection = (checked) => {
    selectedOrderIds.value = setPageSelection(selectedOrderIds.value, pageOrders.value, checked)
  }
  const clearSelection = () => {
    selectedOrderIds.value = []
  }

  // 篩選、重新載入、切換活動後，看不到的訂單自動取消勾選，避免批次改到畫面外的訂單
  watch(visibleOrders, (orders) => {
    const pruned = pruneSelectedIds(selectedOrderIds.value, orders)
    if (pruned.length !== selectedOrderIds.value.length) selectedOrderIds.value = pruned
  })

  const openBulkAction = (action) => {
    if (selectedCount.value === 0 || isOverSelectionLimit.value || isBulkSubmitting.value) return
    bulkAction.value = action
  }
  const closeBulkAction = () => {
    if (isBulkSubmitting.value) return
    bulkAction.value = null
  }

  const finishBulkAction = async (message, error) => {
    try {
      await refreshAfterChange()
    } finally {
      isBulkSubmitting.value = false
      bulkAction.value = null
      clearSelection()
    }
    // 訊息等重整完才設：重新載入會清掉 errorMessage
    if (message) statusMessage.value = message
    if (error) errorMessage.value = error
  }

  const confirmBulkStatus = async (orderStatus) => {
    if (isBulkSubmitting.value || !isBulkSelectionStatus(orderStatus)) return
    const { orderIds, canceledCount } = statusPlan.value
    if (orderIds.length === 0) return

    isBulkSubmitting.value = true
    errorMessage.value = ''
    statusMessage.value = ''

    let result
    try {
      result = await bulkUpdateOrderStatus(orderIds, Number(orderStatus))
    } catch (err) {
      // 失敗時關掉視窗（錯誤訊息顯示在頁面上），保留勾選方便重試
      isBulkSubmitting.value = false
      bulkAction.value = null
      errorMessage.value = err?.message || '批次更新訂單狀態失敗'
      return
    }

    await finishBulkAction(
      describeBulkStatusResult({
        label: getOrderStatusLabel(orderStatus),
        requestedCount: result?.requestedCount ?? orderIds.length,
        updatedCount: result?.updatedCount ?? 0,
        skippedCanceled: canceledCount,
      }),
    )
  }

  // 確認信 / LINE 都是一筆一筆送（後端一次只處理一筆），單筆失敗不影響其他筆；回傳成功數與失敗清單。
  const runSequentially = async (orderIds, send, fallbackMessage) => {
    sendProgress.value = { done: 0, total: orderIds.length }
    let sentCount = 0
    const failures = []
    for (const orderId of orderIds) {
      try {
        await send(orderId)
        sentCount += 1
      } catch (err) {
        failures.push({ orderId, message: err?.message || fallbackMessage })
      }
      sendProgress.value = { done: sendProgress.value.done + 1, total: orderIds.length }
    }
    return { sentCount, failures }
  }

  const getOrderLabels = () =>
    new Map(selectedOrders.value.map((order) => [Number(order.id), formatOrderNumber(order)]))

  // 確認信會改訂單狀態（1 → 2），全部跑完才重整一次。
  const confirmBulkEmail = async () => {
    if (isBulkSubmitting.value) return
    const { orderIds, skippedCount } = emailPlan.value
    if (orderIds.length === 0) return

    isBulkSubmitting.value = true
    errorMessage.value = ''
    statusMessage.value = ''

    const labelById = getOrderLabels()
    const { sentCount, failures } = await runSequentially(
      orderIds,
      (orderId) => sendOrderConfirmationEmail(orderId, { silent: true }),
      '寄送失敗',
    )

    await finishBulkAction(
      describeBulkEmailResult({ sentCount, failures, skippedCount }),
      describeBulkFailures(failures, labelById, '寄送'),
    )
  }

  // LINE 通知不改訂單狀態；仍走 finishBulkAction 重整，與其他批次操作一致（也順便清掉勾選）。
  const confirmBulkLine = async () => {
    if (isBulkSubmitting.value) return
    const { orderIds, noLineCount, statusSkippedCount } = linePlan.value
    if (orderIds.length === 0) return

    isBulkSubmitting.value = true
    errorMessage.value = ''
    statusMessage.value = ''

    const labelById = getOrderLabels()
    const { sentCount, failures } = await runSequentially(
      orderIds,
      (orderId) => sendOrderLineNotification(orderId, { silent: true }),
      '發送失敗',
    )

    await finishBulkAction(
      describeBulkLineResult({ sentCount, failures, noLineCount, statusSkippedCount }),
      describeBulkFailures(failures, labelById, 'LINE 發送'),
    )
  }

  return {
    selectedOrderIds,
    selectedOrders,
    selectedCount,
    isOverSelectionLimit,
    pageSelectionState,
    statusPlan,
    emailPlan,
    linePlan,
    bulkAction,
    isBulkSubmitting,
    sendProgress,
    isOrderSelected,
    toggleOrderSelection,
    togglePageSelection,
    clearSelection,
    openBulkAction,
    closeBulkAction,
    confirmBulkStatus,
    confirmBulkEmail,
    confirmBulkLine,
  }
}
