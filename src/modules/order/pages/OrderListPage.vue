<script setup>
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { storeToRefs } from 'pinia'
import OrderDeleteConfirmDialog from '@/modules/order/components/OrderDeleteConfirmDialog.vue'
import OrderBulkStatusConfirmDialog from '@/modules/order/components/OrderBulkStatusConfirmDialog.vue'
import OrderSelectionBulkDialog from '@/modules/order/components/OrderSelectionBulkDialog.vue'
import ActivityStorePickupUrlDialog from '@/modules/order/components/ActivityStorePickupUrlDialog.vue'
import OrderDetailPanel from '@/modules/order/components/OrderDetailPanel.vue'
import OrderFormDialog from '@/modules/order/components/OrderFormDialog.vue'
import OrderStatusChip from '@/modules/order/components/OrderStatusChip.vue'
import OrderStatusFilter from '@/modules/order/components/OrderStatusFilter.vue'
import { useOrders, ORDER_ACTIVITY_TABS } from '@/modules/order/composables/useOrders'
import { useOrderBulkSelection, ORDER_BULK_ACTIONS } from '@/modules/order/composables/useOrderBulkSelection'
import { useOrderForm } from '@/modules/order/composables/useOrderForm'
import { useOrderRowActions } from '@/modules/order/composables/useOrderRowActions'
import { useNewOrdersStore } from '@/modules/order/stores/newOrdersStore'
import { createOrderColumns } from '@/modules/order/utils/orderColumns'
import { MAX_BULK_ORDER_COUNT } from '@/modules/order/utils/orderSelection'
import {
  formatOrderNumber,
  isValidStorePickupUrl,
} from '@/modules/order/utils/orderDisplay'
import { canDeleteOrder } from '@/modules/order/utils/orderStatuses'
import {
  getActivityKindText,
  getActivityStatusBadge,
  isActivityReadOnly,
} from '@/modules/order/utils/activityOrderStatus'
import {
  deleteOrder,
  getOrderDetail,
  bulkUpdateActivityOrderStatus,
  updateActivityStorePickupUrl,
} from '@/modules/order/api/orderApi'
import DetailDrawer from '@/shared/components/DetailDrawer.vue'
import PageHeading from '@/shared/components/PageHeading.vue'
import PageShell from '@/shared/components/PageShell.vue'
import MessageBlock from '@/shared/components/MessageBlock.vue'
import ColumnPicker from '@/shared/components/ColumnPicker.vue'
import RowActionsMenu from '@/shared/components/RowActionsMenu.vue'
import { useDialogScrollLock } from '@/shared/composables/useDialogScrollLock'
import { useColumnPreferences } from '@/shared/composables/useColumnPreferences'
import { useElementWidth } from '@/shared/composables/useElementWidth'
import { useTableSort } from '@/shared/composables/useTableSort'
import { useTablePagination } from '@/shared/composables/useTablePagination'
import { findItemIndexById, getAdjacentItem } from '@/shared/utils/detailNavigation'
import { formatCurrency } from '@/shared/utils/format'
import { getVisibleColumns } from '@/shared/utils/tableColumns'
import { ActivityEnum, toDisplayDateTime } from '@/modules/activity/utils/activityMapper'
import {
  ORDER_STATUS_OPTIONS,
  PAYMENT_STATUS_OPTIONS,
  SHIPPING_PAYMENT_STATUS_OPTIONS,
  getOrderStatusLabel,
} from '@/modules/order/utils/orderStatuses'
import ActionIcon from '@/shared/components/ActionIcon.vue'
import AppButton from '@/shared/components/AppButton.vue'
import { NAV_ICON_PATHS } from '@/shared/constants/navigation'

const BULK_STATUS_PREORDER_COMPLETED = 4
const BULK_STATUS_STOCKED = 5
const BULK_SOURCE_CUSTOMER_PAID = 3

// 訂單頁版面（活動列表 + 訂單表格）寬度到這裡以上，明細排在表格右邊（不蓋住表格）；
// 不到就從右側滑出蓋在表格上。240（活動）+ 684（表格欄，含內距，表格最小 640）+ 380（明細）+ 兩個間距 36。
const ORDER_DETAIL_INLINE_MIN_WIDTH = 1340

const errorMessage = ref('')
const statusMessage = ref('')
const selectedOrder = ref(null)
const isLoadingDetail = ref(false)
const highlightedOrderId = ref(null)
// 明細是否打開。和 selectedOrder 分開：編輯訂單也會載入 selectedOrder，但不代表要打開明細。
const isDetailVisible = ref(false)

const route = useRoute()

// 未處理訂單數：與側欄訂單徽章共用同一份全域資料，這裡用來在活動列表標示各活動待處理筆數
const newOrdersStore = useNewOrdersStore()
const { countsByActivity } = storeToRefs(newOrdersStore)
const pendingOrderCount = (activityId) => countsByActivity.value[activityId] || 0

const mutationOrderStatusOptions = ORDER_STATUS_OPTIONS
const paymentStatusOptions = PAYMENT_STATUS_OPTIONS

const orderColumns = createOrderColumns()
// 「欄位」選單自選的顯示欄位（記在瀏覽器）；排序仍用原本的 orderColumns
const {
  columns: displayedOrderColumns,
  columnOptions: orderColumnOptions,
  hasCustomColumns: hasCustomOrderColumns,
  setColumnVisible: setOrderColumnVisible,
  resetColumns: resetOrderColumns,
} = useColumnPreferences('cc-admin:columns:orders', orderColumns)
const visibleOrderColumns = computed(() => getVisibleColumns(displayedOrderColumns.value))

// 每列只留一個「⋯」選單；點訂單編號也能看明細。刪除放最後、紅字，降低誤按；只有已取消的訂單才有刪除（後端也會擋）。
const ORDER_ROW_VIEW_EDIT_ITEMS = [
  { key: 'view', label: '查看明細' },
  { key: 'edit', label: '編輯訂單' },
]
const ORDER_ROW_MENU_ITEMS_WITH_DELETE = [
  ...ORDER_ROW_VIEW_EDIT_ITEMS,
  { key: 'delete', label: '刪除訂單', danger: true },
]
const getOrderRowMenuItems = (order) =>
  canDeleteOrder(order) ? ORDER_ROW_MENU_ITEMS_WITH_DELETE : ORDER_ROW_VIEW_EDIT_ITEMS

const {
  activities,
  selectedActivityId,
  deliveryTypes,
  products,
  orders,
  isLoadingActivities,
  isLoadingOrders,
  searchKeyword,
  statusFilter,
  selectedActivity,
  selectedActivityReadOnly,
  keywordFilteredOrders,
  filteredOrders,
  totalCount,
  hasFiltersApplied,
  activityTab,
  tabActivityCounts,
  loadActivities,
  loadTabSummaries,
  findActivityTab,
  loadDeliveryTypes,
  loadProducts,
  loadOrders,
  refreshAfterOrderChange,
  selectActivity,
  switchActivityTab,
} = useOrders({ errorMessage, selectedOrder })

// 訂單狀態 / 內容變更（編輯、批次改狀態、刪除、寄確認信）後的立即重整：
// 訂單頁資料（活動列表、訂單、明細）與側欄 / 活動徽章的未處理訂單一起重新取得。
const refreshOrderPage = () => Promise.all([refreshAfterOrderChange(), newOrdersStore.refresh()])

const activityTabs = [
  { value: ORDER_ACTIVITY_TABS.INCOMPLETE, label: '尚未結單' },
  {
    value: ORDER_ACTIVITY_TABS.CLOSED,
    label: '已結單',
    bulkStatus: BULK_STATUS_PREORDER_COMPLETED,
    bulkSourceStatus: BULK_SOURCE_CUSTOMER_PAID,
  },
  { value: ORDER_ACTIVITY_TABS.PREORDER_COMPLETED, label: '預購已完成', bulkStatus: BULK_STATUS_STOCKED, bulkSourceStatus: BULK_STATUS_PREORDER_COMPLETED },
  { value: ORDER_ACTIVITY_TABS.STOCKED, label: '商品已入庫' },
  { value: ORDER_ACTIVITY_TABS.COMPLETED, label: '已完成' },
]

const currentTabConfig = computed(() =>
  activityTabs.find((tab) => tab.value === activityTab.value) || activityTabs[0],
)

const currentTabBulkStatus = computed(() => currentTabConfig.value.bulkStatus || null)
const currentTabBulkSourceStatus = computed(() => currentTabConfig.value.bulkSourceStatus ?? null)

// 一鍵批次改狀態只在活動「已結束」時開放（活動仍在進行中時，訂單流程還沒進到收單／出貨階段）。
// 按不了時按鈕直接不顯示。
const canBulkUpdateSelectedActivity = computed(() =>
  Number(selectedActivity.value?.status) === ActivityEnum.Ended,
)

const {
  sortedItems: sortedOrders,
  isSortActive,
  toggleSort,
  getSortIndicator,
} = useTableSort(filteredOrders, orderColumns, {
  key: 'createdAt',
  direction: 'desc',
})

const {
  page,
  pageSize,
  totalPages,
  paginatedItems: pagedOrders,
  paginationSummary,
  goToPreviousPage,
  goToNextPage,
} = useTablePagination(sortedOrders)

// 勾選訂單 → 批次工具列改狀態（3～7）/ 寄確認信 / 發 LINE 通知。選取只留在目前篩選後的清單裡。
const {
  selectedCount: selectedOrderCount,
  isOverSelectionLimit,
  pageSelectionState,
  statusPlan: bulkSelectionStatusPlan,
  emailPlan: bulkSelectionEmailPlan,
  linePlan: bulkSelectionLinePlan,
  bulkAction: selectionBulkAction,
  isBulkSubmitting: isSelectionBulkSubmitting,
  sendProgress: selectionSendProgress,
  isOrderSelected,
  toggleOrderSelection,
  togglePageSelection,
  clearSelection: clearOrderSelection,
  openBulkAction: openSelectionBulkAction,
  closeBulkAction: closeSelectionBulkAction,
  confirmBulkStatus: confirmSelectionBulkStatus,
  confirmBulkEmail: confirmSelectionBulkEmail,
  confirmBulkLine: confirmSelectionBulkLine,
} = useOrderBulkSelection({
  visibleOrders: filteredOrders,
  pageOrders: pagedOrders,
  errorMessage,
  statusMessage,
  refreshAfterChange: refreshOrderPage,
})

const selectionDialogCounts = computed(() => {
  if (selectionBulkAction.value === ORDER_BULK_ACTIONS.EMAIL) {
    return { actionable: bulkSelectionEmailPlan.value.orderIds.length, skipped: bulkSelectionEmailPlan.value.skippedCount }
  }
  if (selectionBulkAction.value === ORDER_BULK_ACTIONS.LINE) {
    const plan = bulkSelectionLinePlan.value
    return { actionable: plan.orderIds.length, skipped: plan.noLineCount + plan.statusSkippedCount }
  }
  return { actionable: bulkSelectionStatusPlan.value.orderIds.length, skipped: bulkSelectionStatusPlan.value.canceledCount }
})

const confirmSelectionBulkAction = (orderStatus) => {
  if (selectionBulkAction.value === ORDER_BULK_ACTIONS.EMAIL) confirmSelectionBulkEmail()
  else if (selectionBulkAction.value === ORDER_BULK_ACTIONS.LINE) confirmSelectionBulkLine()
  else confirmSelectionBulkStatus(orderStatus)
}

const {
  orderForm,
  editingOrderId,
  editingOrder,
  isOrderDialogOpen,
  formErrorMessage,
  isSavingOrder,
  isItemsLocked,
  formProductOptions,
  selectableDeliveryTypes,
  openEditOrder,
  closeOrderDialog,
  addOrderItem,
  removeOrderItem,
  submitOrderForm,
} = useOrderForm({
  selectedActivityId,
  selectedActivityReadOnly,
  deliveryTypes,
  products,
  selectedOrder,
  errorMessage,
  isLoadingDetail,
  loadProducts,
  refreshAfterChange: refreshOrderPage,
})

const {
  downloadingOrderId,
  sendingConfirmationOrderId,
  sendingLineOrderId,
  isSendingConfirmationEmail,
  isSendingLineNotification,
  downloadOrderPdfFile,
  sendConfirmationEmail,
  sendLineNotification,
} = useOrderRowActions({ errorMessage, statusMessage, refreshAfterChange: refreshOrderPage })

const deleteTargetOrder = ref(null)
const isDeletingOrder = ref(false)

const bulkStatusTarget = ref(null)
const isBulkUpdatingStatus = ref(false)

const isStorePickupDialogOpen = ref(false)
const isSavingStorePickupUrl = ref(false)
const storePickupErrorMessage = ref('')

// 活動的 7-11 賣貨便賣場連結：「預購已完成」「商品已入庫」分頁一定顯示（方便補填），
// 其他分頁只在已設定時顯示。href 只綁定 http(s) 網址，避免異常資料變成可執行的連結。
const selectedStorePickupUrl = computed(() => String(selectedActivity.value?.storePickupUrl || '').trim())
const selectedStorePickupHref = computed(() =>
  selectedStorePickupUrl.value && isValidStorePickupUrl(selectedStorePickupUrl.value)
    ? selectedStorePickupUrl.value
    : null,
)
const showsStorePickupBar = computed(() =>
  Boolean(selectedActivity.value) && (
    activityTab.value === ORDER_ACTIVITY_TABS.PREORDER_COMPLETED
    || activityTab.value === ORDER_ACTIVITY_TABS.STOCKED
    || Boolean(selectedActivity.value.storePickupUrl)
  ),
)

const resetFilters = () => {
  searchKeyword.value = ''
  statusFilter.value = ''
  page.value = 1
}

let detailRequestToken = 0

// 打開 / 切換明細。明細已經開著（↑ ↓、上一筆 / 下一筆）時不顯示全域 loading 遮罩，
// 連按時只採用最後一次的回應。
const openOrderDetail = async (orderId) => {
  const token = ++detailRequestToken
  isLoadingDetail.value = true
  errorMessage.value = ''

  try {
    const detail = await getOrderDetail(orderId, { silent: isDetailShown.value })
    if (token !== detailRequestToken) return
    selectedOrder.value = detail
    isDetailVisible.value = Boolean(detail)
  } catch (err) {
    if (token !== detailRequestToken) return
    errorMessage.value = err?.message || '訂單明細載入失敗'
  } finally {
    if (token === detailRequestToken) isLoadingDetail.value = false
  }
}

const isDetailShown = computed(() => isDetailVisible.value && Boolean(selectedOrder.value))

const closeOrderDetail = () => {
  detailRequestToken += 1
  isLoadingDetail.value = false
  isDetailVisible.value = false
  selectedOrder.value = null
}

watch(selectedOrder, (order) => {
  if (!order) isDetailVisible.value = false
})

// 上一筆 / 下一筆照目前篩選 + 排序後的完整清單（可跨表格分頁）
const selectedOrderIndex = computed(() => findItemIndexById(sortedOrders.value, selectedOrder.value?.id))
const hasPreviousOrder = computed(() => selectedOrderIndex.value > 0)
const hasNextOrder = computed(
  () => selectedOrderIndex.value >= 0 && selectedOrderIndex.value < sortedOrders.value.length - 1,
)
const orderDetailPosition = computed(() =>
  selectedOrderIndex.value >= 0 ? `${selectedOrderIndex.value + 1} / ${sortedOrders.value.length}` : '',
)

const showAdjacentOrder = (step) => {
  const target = getAdjacentItem(sortedOrders.value, selectedOrder.value?.id, step)
  if (target) openOrderDetail(target.id)
}
const showPreviousOrder = () => showAdjacentOrder(-1)
const showNextOrder = () => showAdjacentOrder(1)

// 切到別頁的訂單時，表格跟著翻到那一頁，讓標示的那一列看得到
watch(
  () => selectedOrder.value?.id,
  (orderId) => {
    if (!isDetailVisible.value) return
    const index = findItemIndexById(sortedOrders.value, orderId)
    if (index < 0) return
    const targetPage = Math.floor(index / pageSize.value) + 1
    if (targetPage !== page.value) page.value = targetPage
  },
)

const editFromOrderDetail = () => {
  if (selectedOrder.value) openEditOrder(selectedOrder.value)
}

const openDeleteOrder = (order) => {
  deleteTargetOrder.value = order
}

const openDeleteEditingOrder = () => {
  if (!selectedOrder.value?.id) return
  openDeleteOrder(selectedOrder.value)
}

const closeDeleteDialog = () => {
  deleteTargetOrder.value = null
}

const handleOrderRowAction = (order, action) => {
  if (action === 'view') openOrderDetail(order.id)
  else if (action === 'edit') openEditOrder(order)
  else if (action === 'delete' && canDeleteOrder(order)) openDeleteOrder(order)
}

// 刪除成功後立刻重整；重整期間 isDeletingOrder 維持 true，避免重複觸發。
const confirmDeleteOrder = async () => {
  if (!deleteTargetOrder.value || isDeletingOrder.value) return

  const deletedOrderId = deleteTargetOrder.value.id

  isDeletingOrder.value = true
  errorMessage.value = ''

  try {
    try {
      await deleteOrder(deletedOrderId)
    } catch (err) {
      errorMessage.value = err?.message || '訂單刪除失敗'
      return
    }

    if (editingOrderId.value === deletedOrderId) {
      closeOrderDialog()
      editingOrderId.value = null
    }
    if (selectedOrder.value?.id === deletedOrderId) {
      selectedOrder.value = null
    }
    closeDeleteDialog()
    await refreshOrderPage()
  } finally {
    isDeletingOrder.value = false
  }
}

const openBulkStatusDialog = (orderStatus) => {
  if (!selectedActivityId.value || !canBulkUpdateSelectedActivity.value) return
  bulkStatusTarget.value = {
    orderStatus,
    sourceOrderStatus: currentTabBulkSourceStatus.value,
  }
}

const closeBulkStatusDialog = () => {
  bulkStatusTarget.value = null
}

const openStorePickupDialog = () => {
  if (!selectedActivityId.value) return
  storePickupErrorMessage.value = ''
  isStorePickupDialogOpen.value = true
}

const closeStorePickupDialog = () => {
  if (isSavingStorePickupUrl.value) return
  isStorePickupDialogOpen.value = false
  storePickupErrorMessage.value = ''
}

// 儲存成功後重整（活動列表帶回新的 storePickupUrl）再關閉視窗；失敗時錯誤顯示在視窗內，保留輸入內容。
const saveStorePickupUrl = async (newUrl) => {
  if (!selectedActivityId.value || isSavingStorePickupUrl.value) return

  isSavingStorePickupUrl.value = true
  storePickupErrorMessage.value = ''
  errorMessage.value = ''
  statusMessage.value = ''

  try {
    try {
      await updateActivityStorePickupUrl(selectedActivityId.value, newUrl)
    } catch (err) {
      storePickupErrorMessage.value = err?.message || '賣貨便賣場連結更新失敗'
      return
    }

    await refreshOrderPage()
    isStorePickupDialogOpen.value = false
    statusMessage.value = newUrl ? '已更新活動 7-11 賣貨便賣場連結' : '已清除活動 7-11 賣貨便賣場連結'
  } finally {
    isSavingStorePickupUrl.value = false
  }
}

// 批次更新成功後立刻重整（活動多半會因此移到別的分頁）；重整期間 isBulkUpdatingStatus 維持 true，避免重複觸發。
// 改為「預購已完成」時，確認視窗會帶回 payload.storePickupUrl（活動的 7-11 賣貨便賣場連結）一併送出。
const confirmBulkStatusUpdate = async (payload) => {
  if (!bulkStatusTarget.value || !selectedActivityId.value || isBulkUpdatingStatus.value) return

  isBulkUpdatingStatus.value = true
  errorMessage.value = ''
  statusMessage.value = ''

  try {
    let result

    try {
      result = await bulkUpdateActivityOrderStatus(
        selectedActivityId.value,
        bulkStatusTarget.value.orderStatus,
        bulkStatusTarget.value.sourceOrderStatus,
        bulkStatusTarget.value.orderStatus === BULK_STATUS_PREORDER_COMPLETED
          ? payload?.storePickupUrl
          : undefined,
      )
    } catch (err) {
      errorMessage.value = err?.message || '批次更新訂單狀態失敗'
      return
    }

    const updatedCount = Number(result?.updatedCount ?? 0)
    const label = getOrderStatusLabel(bulkStatusTarget.value.orderStatus)
    statusMessage.value = updatedCount > 0
      ? `已將 ${updatedCount} 筆訂單狀態改為「${label}」`
      : `沒有需要更新的訂單（皆已為「${label}」或已取消）`
    closeBulkStatusDialog()
    await refreshOrderPage()
  } finally {
    isBulkUpdatingStatus.value = false
  }
}

watch(selectedActivityId, async () => {
  page.value = 1
  closeOrderDetail()
  await loadOrders()
})

watch([searchKeyword, statusFilter], () => {
  page.value = 1
})

const isAnyOrderDialogOpen = computed(() =>
  Boolean(
    isOrderDialogOpen.value
    || deleteTargetOrder.value
    || bulkStatusTarget.value
    || isStorePickupDialogOpen.value
    || selectionBulkAction.value,
  ),
)

// 版面夠寬時明細排在表格右邊（非遮罩式），否則是從右側滑出的抽屜
const layoutEl = ref(null)
const layoutWidth = useElementWidth(layoutEl)
const isDetailInline = computed(() => layoutWidth.value >= ORDER_DETAIL_INLINE_MIN_WIDTH)

// 抽屜模式下，開表單 / 確認視窗時先把抽屜收起來（視窗關掉後明細會再出現），避免兩層疊在一起
const isDetailRendered = computed(() =>
  isDetailShown.value && (isDetailInline.value || !isAnyOrderDialogOpen.value),
)

useDialogScrollLock(computed(() =>
  isAnyOrderDialogOpen.value || (isDetailShown.value && !isDetailInline.value),
))

const isTypingTarget = (element) =>
  Boolean(element) && (element.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(element.tagName))

// 明細開著時，鍵盤 ↑ ↓ 切換上一筆 / 下一筆。正在輸入文字、開著視窗、
// 或其他元件已經處理掉這個按鍵（例如「⋯」選單裡的方向鍵）時不動作。
const onDetailNavigationKeydown = (event) => {
  if (!isDetailShown.value || isAnyOrderDialogOpen.value) return
  if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
  if (isTypingTarget(event.target)) return

  if (event.key === 'ArrowDown' && hasNextOrder.value) {
    event.preventDefault()
    showNextOrder()
  } else if (event.key === 'ArrowUp' && hasPreviousOrder.value) {
    event.preventDefault()
    showPreviousOrder()
  }
}

let highlightTimer = null

// 從首頁「兩週內的訂單」等處點進來時，暫時標示該筆訂單（幾秒後淡出）
const highlightOrder = (orderId) => {
  highlightedOrderId.value = orderId
  if (highlightTimer) clearTimeout(highlightTimer)
  highlightTimer = setTimeout(() => {
    highlightedOrderId.value = null
    highlightTimer = null
  }, 5000)
}

// 依網址參數選取活動、標示訂單並打開它的明細（onMounted 與換頁時各套用一次）。
// 活動不在目前的流程分頁時（例如從活動商品頁的「訂單」頁籤進來），先切到該活動所在的分頁。
// 入口：首頁「兩週內的訂單」、顧客詳情的訂單、Ctrl K 全域搜尋。
const applyRouteSelection = async () => {
  const activityIdParam = Number(route.query.activityId)
  const orderIdParam = Number(route.query.orderId)

  if (activityIdParam && Number(selectedActivityId.value) !== activityIdParam) {
    const targetTab = findActivityTab(activityIdParam)
    if (targetTab && targetTab !== activityTab.value) {
      await switchActivityTab(targetTab)
    }
    selectedActivityId.value = activityIdParam
  }

  if (orderIdParam) {
    highlightOrder(orderIdParam)
    // 等「換活動」的 watcher 先跑完（它會關掉明細），再打開這筆的明細
    await nextTick()
    openOrderDetail(orderIdParam)
  }
}

watch(
  () => [route.query.activityId, route.query.orderId],
  () => applyRouteSelection(),
)

onMounted(async () => {
  document.addEventListener('keydown', onDetailNavigationKeydown)
  await Promise.all([loadActivities(), loadDeliveryTypes(), loadTabSummaries()])
  await applyRouteSelection()
})

onUnmounted(() => {
  document.removeEventListener('keydown', onDetailNavigationKeydown)
  if (highlightTimer) clearTimeout(highlightTimer)
})
</script>

<template>
  <PageShell>
    <section class="orders-hero">
      <div class="orders-hero__title">
        <span class="orders-hero__icon" aria-hidden="true">
          <svg viewBox="0 0 24 24">
            <path v-for="path in NAV_ICON_PATHS.receipt" :key="path" :d="path" />
          </svg>
        </span>
        <PageHeading title="訂單管理" />
      </div>
    </section>

    <!-- 流程步驟：序號表示順序，數字是這個階段有幾個活動（背景取得，還不知道時不顯示） -->
    <nav class="order-tabs" role="tablist" aria-label="訂單流程">
      <button
        v-for="(tab, index) in activityTabs"
        :key="tab.value"
        type="button"
        role="tab"
        class="order-tab"
        :class="{ 'order-tab--active': activityTab === tab.value }"
        :aria-selected="activityTab === tab.value"
        :disabled="isLoadingActivities || activityTab === tab.value"
        @click="switchActivityTab(tab.value)"
      >
        <span class="order-tab__step" aria-hidden="true">{{ index + 1 }}</span>
        <span class="order-tab__label">{{ tab.label }}</span>
        <span
          v-if="tabActivityCounts[tab.value] !== null"
          class="order-tab__count"
          :title="`這個階段有 ${tabActivityCounts[tab.value]} 個活動`"
        >
          {{ tabActivityCounts[tab.value] }}<span class="visually-hidden"> 個活動</span>
        </span>
      </button>
    </nav>

    <MessageBlock v-if="errorMessage" tone="error">
      {{ errorMessage }}
    </MessageBlock>

    <MessageBlock v-if="statusMessage" tone="success">
      {{ statusMessage }}
    </MessageBlock>

    <div
      ref="layoutEl"
      class="orders-layout"
      :class="{ 'orders-layout--with-detail': isDetailShown && isDetailInline }"
    >
      <aside class="activity-panel">
        <div class="panel-title">
          <h2>活動</h2>
          <span>{{ activities.length }}</span>
        </div>

        <MessageBlock v-if="!isLoadingActivities && activities.length === 0" tone="empty">
          {{ currentTabConfig.label === '尚未結單' ? '目前沒有可顯示的活動' : `沒有屬於「${currentTabConfig.label}」分頁的活動` }}
        </MessageBlock>

        <div class="activity-list">
          <button
            v-for="activity in activities"
            :key="activity.activityId"
            type="button"
            class="activity-item"
            :class="{
              'activity-item--active': Number(activity.activityId) === Number(selectedActivityId),
              'activity-item--readonly': isActivityReadOnly(activity),
            }"
            @click="selectActivity(activity.activityId)"
          >
            <img
              class="activity-image"
              :src="activity.imageUrl || '/cc-admin-mark.svg'"
              alt=""
            />
            <span class="activity-name-row">
              <span class="activity-name">{{ activity.activityName || `#${activity.activityId}` }}</span>
              <span
                v-if="pendingOrderCount(activity.activityId) > 0"
                class="activity-pending-badge"
                :title="`還有 ${pendingOrderCount(activity.activityId)} 筆未處理訂單`"
                :aria-label="`還有 ${pendingOrderCount(activity.activityId)} 筆未處理訂單`"
              >
                {{ pendingOrderCount(activity.activityId) }}
              </span>
            </span>
            <span class="activity-badges">
              <span
                class="activity-kind-badge"
                :class="{ 'activity-kind-badge--preorder': activity.isPreOrder }"
              >
                {{ getActivityKindText(activity) }}
              </span>
              <span
                v-if="isActivityReadOnly(activity)"
                class="activity-status-badge activity-status-badge--readonly"
              >
                {{ getActivityStatusBadge(activity) }}
              </span>
            </span>
            <span class="activity-time">
              {{ toDisplayDateTime(activity.activeStartTime) }} - {{ toDisplayDateTime(activity.activeEndTime) }}
            </span>
          </button>
        </div>
      </aside>

      <section class="orders-panel">
        <div class="orders-header">
          <div>
            <p class="section-eyebrow">Activity</p>
            <div class="orders-title-row">
              <h2>{{ selectedActivity?.activityName || '訂單列表' }}</h2>
              <span
                v-if="selectedActivity"
                class="activity-kind-badge"
                :class="{ 'activity-kind-badge--preorder': selectedActivity.isPreOrder }"
              >
                {{ getActivityKindText(selectedActivity) }}
              </span>
            </div>
          </div>
          <div class="orders-header-actions">
            <button
              v-if="currentTabBulkStatus === BULK_STATUS_PREORDER_COMPLETED && selectedActivityId && canBulkUpdateSelectedActivity"
              class="bulk-status-button bulk-status-button--preorder"
              type="button"
              aria-label="將此活動所有訂單改為預購已完成"
              title="一鍵改為「預購已完成」"
              :disabled="isBulkUpdatingStatus"
              @click="openBulkStatusDialog(BULK_STATUS_PREORDER_COMPLETED)"
            >
              <ActionIcon name="preorderDone" />
            </button>
            <button
              v-if="currentTabBulkStatus === BULK_STATUS_STOCKED && selectedActivityId && canBulkUpdateSelectedActivity"
              class="bulk-status-button bulk-status-button--stocked"
              type="button"
              aria-label="將此活動所有訂單改為商品已入庫"
              title="一鍵改為「商品已入庫」"
              :disabled="isBulkUpdatingStatus"
              @click="openBulkStatusDialog(BULK_STATUS_STOCKED)"
            >
              <ActionIcon name="stocked" />
            </button>
            <span class="total-pill">{{ totalCount }} 筆</span>
          </div>
        </div>

        <section v-if="showsStorePickupBar" class="store-pickup-bar" aria-label="7-11 賣貨便賣場連結">
          <div class="store-pickup-bar__content">
            <span class="store-pickup-bar__label">7-11 賣貨便賣場連結</span>
            <template v-if="selectedStorePickupUrl">
              <a
                v-if="selectedStorePickupHref"
                :href="selectedStorePickupHref"
                target="_blank"
                rel="noopener noreferrer"
                class="store-pickup-bar__link"
              >{{ selectedStorePickupUrl }}</a>
              <span v-else class="store-pickup-bar__link store-pickup-bar__link--invalid">
                {{ selectedStorePickupUrl }}
              </span>
            </template>
            <span v-else class="store-pickup-bar__empty">尚未設定（選配「7-11 賣貨便」的訂單發送到貨 LINE 通知前請先設定）</span>
          </div>
          <button
            class="store-pickup-bar__button"
            type="button"
            :aria-label="selectedStorePickupUrl ? '編輯賣貨便連結' : '設定賣貨便連結'"
            :title="selectedStorePickupUrl ? '編輯賣貨便連結' : '設定賣貨便連結'"
            :disabled="isSavingStorePickupUrl"
            @click="openStorePickupDialog"
          >
            <ActionIcon :name="selectedStorePickupUrl ? 'edit' : 'link'" />
          </button>
        </section>

        <section class="filter-panel" aria-label="訂單搜尋條件">
          <label class="filter-search">
            <span>搜尋</span>
            <input
              v-model.trim="searchKeyword"
              type="search"
              placeholder="訂單編號、訂購人、LINE 名稱"
            />
          </label>

          <OrderStatusFilter v-model="statusFilter" :orders="keywordFilteredOrders" />

          <div class="filter-actions">
            <div class="filter-summary">
              {{ hasFiltersApplied ? `篩選後 ${totalCount} 筆` : '顯示全部訂單' }}
            </div>
            <ColumnPicker
              :options="orderColumnOptions"
              :has-custom="hasCustomOrderColumns"
              accent="#c48445"
              label="訂單列表顯示欄位"
              @toggle="setOrderColumnVisible"
              @reset="resetOrderColumns"
            />
            <AppButton v-if="hasFiltersApplied" pill icon="filterReset" label="清除條件" @click="resetFilters" />
          </div>
        </section>

        <!-- 勾選後出現的批次工具列 -->
        <section
          v-if="selectedOrderCount > 0"
          class="selection-toolbar"
          role="region"
          aria-label="已勾選訂單的批次操作"
        >
          <span class="selection-toolbar__count" aria-live="polite">
            <span class="selection-toolbar__count-number">{{ selectedOrderCount }}</span> 筆已選取
          </span>
          <span v-if="isOverSelectionLimit" class="selection-toolbar__warning">
            一次最多 {{ MAX_BULK_ORDER_COUNT }} 筆，請減少勾選
          </span>
          <div class="selection-toolbar__actions">
            <!-- 超過上限時批次動作按不了 → 不顯示（上方已有警告文字）；送出中只停用避免閃爍 -->
            <button
              v-if="!isOverSelectionLimit"
              type="button"
              class="selection-toolbar__button selection-toolbar__button--primary"
              :disabled="isSelectionBulkSubmitting"
              @click="openSelectionBulkAction(ORDER_BULK_ACTIONS.STATUS)"
            >
              <ActionIcon name="status" />
              <span>改狀態</span>
            </button>
            <button
              v-if="!isOverSelectionLimit && bulkSelectionEmailPlan.orderIds.length > 0"
              type="button"
              class="selection-toolbar__button"
              :disabled="isSelectionBulkSubmitting"
              @click="openSelectionBulkAction(ORDER_BULK_ACTIONS.EMAIL)"
            >
              <ActionIcon name="mail" />
              <span>寄確認信</span>
            </button>
            <button
              v-if="!isOverSelectionLimit && bulkSelectionLinePlan.orderIds.length > 0"
              type="button"
              class="selection-toolbar__button selection-toolbar__button--line"
              :disabled="isSelectionBulkSubmitting"
              @click="openSelectionBulkAction(ORDER_BULK_ACTIONS.LINE)"
            >
              <ActionIcon name="line" />
              <span>發 LINE 通知</span>
            </button>
            <button
              type="button"
              class="selection-toolbar__button selection-toolbar__button--ghost"
              :disabled="isSelectionBulkSubmitting"
              @click="clearOrderSelection"
            >
              <ActionIcon name="close" />
              <span>取消選取</span>
            </button>
          </div>
        </section>

        <MessageBlock v-if="!selectedActivityId" tone="empty">
          請先選擇活動
        </MessageBlock>

        <MessageBlock v-else-if="!isLoadingOrders && totalCount === 0" tone="empty">
          {{ orders.length ? '沒有符合條件的訂單' : '目前沒有訂單' }}
        </MessageBlock>

        <div v-else class="table-wrap">
          <table>
            <thead>
              <tr>
                <th class="col-select">
                  <input
                    type="checkbox"
                    class="row-checkbox"
                    aria-label="勾選這一頁的訂單"
                    :checked="pageSelectionState.checked"
                    :indeterminate="pageSelectionState.indeterminate"
                    :disabled="isSelectionBulkSubmitting || pagedOrders.length === 0"
                    @change="togglePageSelection($event.target.checked)"
                  />
                </th>
                <th
                  v-for="column in visibleOrderColumns"
                  :key="column.key"
                  :class="`col-${column.key}`"
                >
                  <button
                    v-if="column.sortable"
                    class="table-sort-button"
                    type="button"
                    :class="{ 'is-active': isSortActive(column) }"
                    @click="toggleSort(column)"
                  >
                    <span>{{ column.label }}</span>
                    <span class="sort-indicator" aria-hidden="true">{{ getSortIndicator(column) }}</span>
                  </button>
                  <span v-else>{{ column.label }}</span>
                </th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="order in pagedOrders"
                :key="order.id"
                :class="{
                  'order-row--highlight': Number(order.id) === Number(highlightedOrderId),
                  'order-row--selected': isDetailShown && Number(order.id) === Number(selectedOrder?.id),
                  'order-row--checked': isOrderSelected(order.id),
                }"
              >
                <td class="col-select">
                  <input
                    type="checkbox"
                    class="row-checkbox"
                    :aria-label="`勾選訂單 ${formatOrderNumber(order)}`"
                    :checked="isOrderSelected(order.id)"
                    :disabled="isSelectionBulkSubmitting"
                    @change="toggleOrderSelection(order.id)"
                  />
                </td>
                <td v-for="column in visibleOrderColumns" :key="column.key" :class="`col-${column.key}`">
                  <button
                    v-if="column.key === 'id'"
                    type="button"
                    class="order-number-button"
                    :title="`查看訂單 ${formatOrderNumber(order)}`"
                    @click="openOrderDetail(order.id)"
                  >
                    {{ formatOrderNumber(order) }}
                  </button>
                  <template v-else-if="column.key === 'subscriberName'">{{ order.subscriberName }}</template>
                  <template v-else-if="column.key === 'memberDisplayName'">{{ order.memberDisplayName || '—' }}</template>
                  <template v-else-if="column.key === 'subscriberBank'">{{ order.subscriberBank }}</template>
                  <template v-else-if="column.key === 'total'">{{ formatCurrency(order.grandTotal) }}</template>
                  <OrderStatusChip v-else-if="column.key === 'orderStatus'" :status="order.orderStatus" />
                  <template v-else-if="column.key === 'createdAt'">{{ toDisplayDateTime(order.createdAt) }}</template>
                  <RowActionsMenu
                    v-else-if="column.key === 'actions'"
                    :items="getOrderRowMenuItems(order)"
                    :label="`訂單 ${formatOrderNumber(order)} 的操作`"
                    accent="#c48445"
                    @select="handleOrderRowAction(order, $event)"
                  />
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <div class="pager">
          <AppButton
            pill
            icon="chevronLeft"
            label="上一頁"
            :class="{ 'is-unavailable': page <= 1 }"
            :disabled="page <= 1"
            @click="goToPreviousPage"
          />
          <span>{{ paginationSummary }}</span>
          <AppButton
            pill
            icon="chevronRight"
            label="下一頁"
            :class="{ 'is-unavailable': totalPages === 0 || page >= totalPages }"
            :disabled="totalPages === 0 || page >= totalPages"
            @click="goToNextPage"
          />
        </div>

      </section>

      <!-- 訂單明細：寬版面排在表格右邊（inline），較窄時從右側滑出。切換模式時重新掛載，焦點 / Esc 行為才會跟著換。 -->
      <DetailDrawer
        v-if="isDetailRendered"
        :key="isDetailInline ? 'inline' : 'drawer'"
        :class="{ 'order-detail-column': isDetailInline }"
        :inline="isDetailInline"
        :title="formatOrderNumber(selectedOrder)"
        :eyebrow="`ORDER #${selectedOrder.id}`"
        accent="#c48445"
        labelled-by-id="order-detail-title"
        :has-previous="hasPreviousOrder"
        :has-next="hasNextOrder"
        :position-label="orderDetailPosition"
        @close="closeOrderDetail"
        @previous="showPreviousOrder"
        @next="showNextOrder"
      >
        <OrderDetailPanel
          :order="selectedOrder"
          :is-loading="isLoadingDetail"
          :downloading-order-id="downloadingOrderId"
          :sending-confirmation-order-id="sendingConfirmationOrderId"
          :sending-line-order-id="sendingLineOrderId"
          :is-sending-confirmation-email="isSendingConfirmationEmail"
          :is-sending-line-notification="isSendingLineNotification"
          @edit="editFromOrderDetail"
          @download="downloadOrderPdfFile(selectedOrder.id)"
          @send-email="sendConfirmationEmail(selectedOrder.id)"
          @send-line="sendLineNotification(selectedOrder.id)"
        />
      </DetailDrawer>
    </div>

    <OrderFormDialog
      v-if="isOrderDialogOpen"
      :form="orderForm"
      :editing-order-id="editingOrderId"
      :products="formProductOptions"
      :delivery-types="selectableDeliveryTypes"
      :order-status-options="mutationOrderStatusOptions"
      :payment-status-options="paymentStatusOptions"
      :shipping-payment-status-options="SHIPPING_PAYMENT_STATUS_OPTIONS"
      :is-saving="isSavingOrder"
      :items-locked="isItemsLocked"
      :error-message="formErrorMessage"
      :original-order="editingOrder"
      @close="closeOrderDialog"
      @submit="submitOrderForm"
      @add-item="addOrderItem"
      @remove-item="removeOrderItem"
      @delete="openDeleteEditingOrder"
    />

    <OrderDeleteConfirmDialog
      v-if="deleteTargetOrder"
      :order="deleteTargetOrder"
      :is-deleting="isDeletingOrder"
      @close="closeDeleteDialog"
      @confirm="confirmDeleteOrder"
    />

    <OrderBulkStatusConfirmDialog
      v-if="bulkStatusTarget"
      :activity-name="selectedActivity?.activityName || ''"
      :order-status="bulkStatusTarget.orderStatus"
      :source-order-status="bulkStatusTarget.sourceOrderStatus"
      :initial-store-pickup-url="selectedActivity?.storePickupUrl || ''"
      :is-submitting="isBulkUpdatingStatus"
      @close="closeBulkStatusDialog"
      @confirm="confirmBulkStatusUpdate"
    />

    <OrderSelectionBulkDialog
      v-if="selectionBulkAction"
      :mode="selectionBulkAction"
      :selected-count="selectedOrderCount"
      :actionable-count="selectionDialogCounts.actionable"
      :skipped-count="selectionDialogCounts.skipped"
      :is-submitting="isSelectionBulkSubmitting"
      :progress="selectionSendProgress"
      :line-plan="bulkSelectionLinePlan"
      @close="closeSelectionBulkAction"
      @confirm="confirmSelectionBulkAction"
    />

    <ActivityStorePickupUrlDialog
      v-if="isStorePickupDialogOpen"
      :activity-name="selectedActivity?.activityName || ''"
      :initial-store-pickup-url="selectedActivity?.storePickupUrl || ''"
      :is-submitting="isSavingStorePickupUrl"
      :error-message="storePickupErrorMessage"
      @close="closeStorePickupDialog"
      @save="saveStorePickupUrl"
    />
  </PageShell>
</template>

<style scoped lang="scss" src="../styles/order-list.scss"></style>

<style scoped>
tbody tr.order-row--highlight > td {
  background: #fff6ce;
  animation: order-row-flash 1.4s ease;
}

@keyframes order-row-flash {
  from {
    background: #ffe08a;
  }

  to {
    background: #fff6ce;
  }
}
</style>
