<script setup>
import { computed, nextTick, onMounted, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import CustomSelect from '@/shared/components/CustomSelect.vue'
import ColumnPicker from '@/shared/components/ColumnPicker.vue'
import { useColumnPreferences } from '@/shared/composables/useColumnPreferences'
import ProductStockTransactionDialog from '@/modules/inventory/components/ProductStockTransactionDialog.vue'
import ProductStockTransactionHistoryDialog from '@/modules/inventory/components/ProductStockTransactionHistoryDialog.vue'
import InventoryActivityGroup from '@/modules/inventory/components/InventoryActivityGroup.vue'
import PageHeading from '@/shared/components/PageHeading.vue'
import PageShell from '@/shared/components/PageShell.vue'
import PanelCard from '@/shared/components/PanelCard.vue'
import MessageBlock from '@/shared/components/MessageBlock.vue'
import ProductDetailDrawer from '@/shared/components/ProductDetailDrawer.vue'
import ActionIcon from '@/shared/components/ActionIcon.vue'
import AppButton from '@/shared/components/AppButton.vue'
import { NAV_ICON_PATHS } from '@/shared/constants/navigation'
import { useTableSort } from '@/shared/composables/useTableSort'
import { useDetailDrawer } from '@/shared/composables/useDetailDrawer'
import { useDialogScrollLock } from '@/shared/composables/useDialogScrollLock'
import { stripHtml } from '@/shared/utils/html'
import { formatDateTime } from '@/shared/utils/format'
import { formatCodeOptionLabel } from '@/shared/utils/systemCodeOptions'
import { PRODUCT_STOCK_FILTERS, createEmptyProductFilters } from '@/modules/activityProduct/utils/productFilters'
import { toNumber } from '@/modules/activityProduct/utils/productMapper'
import { createProductTableColumns } from '@/modules/activityProduct/utils/productTableColumns'
import { createProductTypeNameGetter, getCostTwd } from '@/modules/activityProduct/utils/productPricing'
import { useInventoryProducts } from '@/modules/inventory/composables/useInventoryProducts'
import { useStockTransaction } from '@/modules/inventory/composables/useStockTransaction'
import { useStockTransactionHistory } from '@/modules/inventory/composables/useStockTransactionHistory'
import { useSingleSelectFilters } from '@/modules/inventory/composables/useSingleSelectFilters'
import {
  INVENTORY_MODES,
  countInventoryProductsByMode,
  createInventoryActivityCollapseKey,
  createInventoryActivityGroups,
  filterInventoryProductsByActivity,
  filterInventoryProductsByMode,
  getInventoryModeEmptyText,
  pickInventoryModeWithProducts,
} from '@/modules/inventory/utils/inventoryProductGroups'

const productStockOptions = [
  {
    value: PRODUCT_STOCK_FILTERS.inStock,
    label: '尚有庫存',
  },
  {
    value: PRODUCT_STOCK_FILTERS.outStock,
    label: '缺貨',
  },
]
const inventoryTabs = [
  {
    mode: INVENTORY_MODES.readyStock,
    label: '現貨',
    tabId: 'inventory-tab-ready-stock',
    panelId: 'inventory-panel-ready-stock',
  },
  {
    mode: INVENTORY_MODES.preOrder,
    label: '預購',
    tabId: 'inventory-tab-pre-order',
    panelId: 'inventory-panel-pre-order',
  },
]

const errorMessage = ref('')
const statusMessage = ref('')
const searchFilters = reactive(createEmptyProductFilters())

const route = useRoute()
const router = useRouter()

// 網址 ?activityId=（從商品管理頁的「庫存」頁籤進來）：只顯示這個活動的商品，篩選列上顯示可移除的標籤
const activityFilterId = computed(() => {
  const id = Number(route.query.activityId)
  return Number.isFinite(id) && id > 0 ? id : null
})

const inventoryRuleText = '庫存數量與庫存狀態皆依庫存異動資料回傳；訂購數量為有效訂單件數減出貨。現貨商品庫存為 0 也會顯示，可直接進貨。'

const {
  products,
  productTypes,
  isLoadingProducts,
  isLoadingProductTypes,
  loadProductTypes,
  loadProducts,
  refreshProducts,
  filteredProducts,
  hasFiltersApplied,
} = useInventoryProducts({ searchFilters, errorMessage, activityFilterId })

const activityFilterProducts = computed(() =>
  activityFilterId.value ? filterInventoryProductsByActivity(products.value, activityFilterId.value) : [],
)
const activityFilterLabel = computed(() => {
  if (!activityFilterId.value) return ''
  const name = activityFilterProducts.value.find((product) => product.activityName)?.activityName
  return name || `活動 #${activityFilterId.value}`
})

const clearActivityFilter = () => {
  if (!activityFilterId.value) return
  const { activityId: _removed, ...restQuery } = route.query
  router.replace({ query: restQuery })
}

const formatCurrency = (value, prefix = 'NT$') => `${prefix} ${toNumber(value).toLocaleString()}`

const getProductTypeName = createProductTypeNameGetter(productTypes)

const productTableColumns = createProductTableColumns({
  getProductTypeName,
  getCostTwd,
  stripHtml,
  includeActions: true,
  includeOrderedAmount: true,
})

// 「欄位」選單自選的顯示欄位（記在瀏覽器，和活動商品頁分開記）；排序仍用 productTableColumns
const {
  columns: displayedProductColumns,
  columnOptions: productColumnOptions,
  hasCustomColumns: hasCustomProductColumns,
  setColumnVisible: setProductColumnVisible,
  resetColumns: resetProductColumns,
} = useColumnPreferences('cc-admin:columns:inventory', productTableColumns)

const activeInventoryMode = ref(INVENTORY_MODES.readyStock)
const inventoryTabButtons = ref([])
const collapsedActivityKeys = reactive({})

const filteredProductModeCounts = computed(() =>
  countInventoryProductsByMode(filteredProducts.value),
)
const totalProductModeCounts = computed(() =>
  countInventoryProductsByMode(products.value),
)
const currentModeFilteredProducts = computed(() =>
  filterInventoryProductsByMode(
    filteredProducts.value,
    activeInventoryMode.value,
  ),
)

const {
  sortedItems: sortedCurrentModeProducts,
  isSortActive: isProductSortActive,
  toggleSort: toggleProductSort,
  getSortAriaSort: getProductSortAriaSort,
  getSortButtonLabel: getProductSortButtonLabel,
  getSortIndicator: getProductSortIndicator,
} = useTableSort(currentModeFilteredProducts, productTableColumns, {
  key: 'updatedAt',
  direction: 'desc',
})

const currentActivityGroups = computed(() =>
  createInventoryActivityGroups(sortedCurrentModeProducts.value),
)
// 詳細資料抽屜的上一筆 / 下一筆照畫面上的順序走（活動分組 → 組內排序），收合的分組也走得到
const currentDisplayProducts = computed(() =>
  currentActivityGroups.value.flatMap((group) => group.products),
)
const currentEmptyProductText = computed(() => {
  if (activityFilterId.value && !activityFilterProducts.value.length) {
    return '這個活動目前沒有需要在庫存管理處理的商品'
  }
  return getInventoryModeEmptyText({
    mode: activeInventoryMode.value,
    modeTotalCount: totalProductModeCounts.value[activeInventoryMode.value],
    modeFilteredCount:
      filteredProductModeCounts.value[activeInventoryMode.value],
  })
})

// 帶活動進來時，停在這個活動有商品的現貨 / 預購分頁（商品載入完、或換了活動時各判斷一次）
watch(
  () => [activityFilterId.value, isLoadingProducts.value],
  ([activityId, isLoading]) => {
    if (!activityId || isLoading) return
    activeInventoryMode.value = pickInventoryModeWithProducts(
      activityFilterProducts.value,
      activeInventoryMode.value,
    )
  },
)

const selectInventoryMode = (mode) => {
  if (!inventoryTabs.some((tab) => tab.mode === mode)) return

  activeInventoryMode.value = mode
}

const selectInventoryTabByIndex = (index) => {
  const tabCount = inventoryTabs.length
  const normalizedIndex = (index + tabCount) % tabCount
  const tab = inventoryTabs[normalizedIndex]

  selectInventoryMode(tab.mode)
  nextTick(() => inventoryTabButtons.value[normalizedIndex]?.focus())
}

const handleInventoryTabKeydown = (event) => {
  const currentIndex = inventoryTabs.findIndex(
    (tab) => tab.mode === activeInventoryMode.value,
  )

  if (event.key === 'ArrowRight') {
    event.preventDefault()
    selectInventoryTabByIndex(currentIndex + 1)
  } else if (event.key === 'ArrowLeft') {
    event.preventDefault()
    selectInventoryTabByIndex(currentIndex - 1)
  } else if (event.key === 'Home') {
    event.preventDefault()
    selectInventoryTabByIndex(0)
  } else if (event.key === 'End') {
    event.preventDefault()
    selectInventoryTabByIndex(inventoryTabs.length - 1)
  }
}

const getActivityCollapseKey = (group) =>
  createInventoryActivityCollapseKey(
    activeInventoryMode.value,
    group.activityId,
  )

const isActivityGroupCollapsed = (group) =>
  collapsedActivityKeys[getActivityCollapseKey(group)] === true

const toggleActivityGroup = (group) => {
  const key = getActivityCollapseKey(group)
  collapsedActivityKeys[key] = !collapsedActivityKeys[key]
}

const getActivityPanelId = (group) =>
  `inventory-activity-panel-${getActivityCollapseKey(group).replace(':', '-')}`

const {
  openSelectKey,
  selectedProductTypeId,
  selectedStockStatus,
  isSelectOpen,
  toggleSelect,
  selectProductType,
  selectStockStatus,
  productTypeSelectLabel,
  stockStatusSelectLabel,
} = useSingleSelectFilters({
  searchFilters,
  productTypes,
  isLoadingProductTypes,
  productStockOptions,
})

const {
  selectedTransactionProduct,
  isTransactionDialogOpen,
  isSavingTransaction,
  transactionOrders,
  isLoadingTransactionOrders,
  transactionErrorMessage,
  transactionInOrOut,
  transactionForm,
  openTransactionDialog,
  selectTransactionOrder,
  closeTransactionDialog,
  saveTransaction,
} = useStockTransaction({ loadProducts: refreshProducts, statusMessage, errorMessage })

const {
  selectedHistoryProduct,
  isHistoryDialogOpen,
  isLoadingHistory,
  transactionHistory,
  historyErrorMessage,
  pendingDeleteTransaction,
  isDeletingTransaction,
  deleteErrorMessage,
  editingTransaction,
  editForm,
  isSavingEdit,
  editErrorMessage,
  openTransactionHistory,
  closeTransactionHistory,
  startEditTransaction,
  cancelEditTransaction,
  saveEditTransaction,
  requestDeleteTransaction,
  cancelDeleteTransaction,
  confirmDeleteTransaction,
} = useStockTransactionHistory({ onChanged: refreshProducts, statusMessage })

const {
  selectedItem: detailProduct,
  isDetailOpen: isProductDetailOpen,
  hasPrevious: hasPreviousProduct,
  hasNext: hasNextProduct,
  positionLabel: productDetailPosition,
  openDetail: openProductDetail,
  closeDetail: closeProductDetail,
  showPrevious: showPreviousProduct,
  showNext: showNextProduct,
} = useDetailDrawer(currentDisplayProducts)

// 抽屜裡的進貨 / 出貨 / 明細：先關抽屜再開對應視窗，避免兩層疊在一起
const runFromProductDetail = (action) => () => {
  const product = detailProduct.value
  closeProductDetail()
  if (product) action(product)
}
const stockInFromProductDetail = runFromProductDetail((product) => openTransactionDialog(product, true))
const stockOutFromProductDetail = runFromProductDetail((product) => openTransactionDialog(product, false))
const stockHistoryFromProductDetail = runFromProductDetail(openTransactionHistory)

const isAnyDialogOpen = computed(
  () =>
    isProductDetailOpen.value ||
    isTransactionDialogOpen.value ||
    isHistoryDialogOpen.value,
)
useDialogScrollLock(isAnyDialogOpen)

const clearSearchFilters = () => {
  Object.assign(searchFilters, createEmptyProductFilters())
  clearActivityFilter()
}

onMounted(async () => {
  isLoadingProducts.value = true
  await Promise.all([loadProductTypes(), loadProducts()])
})
</script>

<template>
  <PageShell class="inventory-page">
    <section class="inventory-hero">
      <div class="inventory-hero__title">
        <span class="inventory-hero__icon" aria-hidden="true">
          <svg viewBox="0 0 24 24">
            <path v-for="path in NAV_ICON_PATHS.inventory" :key="path" :d="path" />
          </svg>
        </span>
        <PageHeading title="庫存管理" />
      </div>
    </section>

    <MessageBlock v-if="errorMessage" tone="error">
      {{ errorMessage }}
    </MessageBlock>
    <MessageBlock v-if="statusMessage" tone="success" module="inventory">
      {{ statusMessage }}
    </MessageBlock>

    <div class="inventory-layout">
      <PanelCard accent class="inventory-products-panel">
        <div class="inventory-panel-heading">
          <div class="inventory-title-row">
            <span class="management-title-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24">
                <path v-for="path in NAV_ICON_PATHS.inventory" :key="path" :d="path" />
              </svg>
            </span>
            <div class="inventory-title-copy">
              <h2>全部庫存</h2>
              <p>{{ inventoryRuleText }}</p>
            </div>
          </div>
        </div>

        <section class="inventory-filter-panel" aria-label="庫存搜尋條件">
          <!-- 放第一個並佔滿整列，下面的篩選欄位排版不受影響 -->
          <div v-if="activityFilterId" class="inventory-activity-filter">
            <span class="inventory-activity-filter__label">只顯示活動</span>
            <span class="inventory-activity-filter__chip">
              <span>{{ activityFilterLabel }}</span>
              <button
                type="button"
                class="inventory-activity-filter__remove"
                :aria-label="`取消只顯示活動「${activityFilterLabel}」`"
                title="顯示全部活動"
                @click="clearActivityFilter"
              >
                <ActionIcon name="close" />
              </button>
            </span>
          </div>

          <label class="inventory-filter-field">
            <span>商品名稱</span>
            <input v-model.trim="searchFilters.name" type="search" placeholder="搜尋商品名稱" />
          </label>

          <div class="inventory-filter-field">
            <span>商品類型</span>
            <CustomSelect
              tone="inventory"
              :label="productTypeSelectLabel"
              :open="isSelectOpen('productType')"
              :disabled="isLoadingProductTypes"
              @toggle="toggleSelect('productType', isLoadingProductTypes)"
            >
              <button class="custom-select-option" type="button" @click="selectProductType('')">全部類型</button>
              <button
                v-for="productType in productTypes"
                :key="productType.id"
                class="custom-select-option"
                type="button"
                @click="selectProductType(productType.id)"
              >
                {{ formatCodeOptionLabel(productType) }}
              </button>
            </CustomSelect>
          </div>

          <div class="inventory-filter-field">
            <span>庫存狀態</span>
            <CustomSelect
              tone="inventory"
              :label="stockStatusSelectLabel"
              :open="isSelectOpen('stockStatus')"
              @toggle="toggleSelect('stockStatus')"
            >
              <button class="custom-select-option" type="button" @click="selectStockStatus('')">全部狀態</button>
              <button
                v-for="option in productStockOptions"
                :key="option.value"
                class="custom-select-option"
                type="button"
                @click="selectStockStatus(option.value)"
              >
                {{ option.label }}
              </button>
            </CustomSelect>
          </div>

          <div class="inventory-filter-actions">
            <ColumnPicker
              :options="productColumnOptions"
              :has-custom="hasCustomProductColumns"
              accent="#277867"
              label="庫存列表顯示欄位"
              @toggle="setProductColumnVisible"
              @reset="resetProductColumns"
            />
            <AppButton v-if="hasFiltersApplied" pill icon="filterReset" label="清除篩選" @click="clearSearchFilters" />
          </div>
        </section>

        <div class="inventory-tabs" role="tablist" aria-label="庫存活動模式">
          <button
            v-for="tab in inventoryTabs"
            :id="tab.tabId"
            ref="inventoryTabButtons"
            :key="tab.mode"
            class="inventory-tab"
            :class="{ 'is-active': activeInventoryMode === tab.mode }"
            type="button"
            role="tab"
            :aria-selected="activeInventoryMode === tab.mode"
            :aria-controls="tab.panelId"
            :tabindex="activeInventoryMode === tab.mode ? 0 : -1"
            @click="selectInventoryMode(tab.mode)"
            @keydown="handleInventoryTabKeydown"
          >
            <span>{{ tab.label }}</span>
            <span class="inventory-tab__count">
              {{ filteredProductModeCounts[tab.mode] }} 筆
            </span>
          </button>
        </div>

        <section
          v-for="tab in inventoryTabs"
          v-show="activeInventoryMode === tab.mode"
          :id="tab.panelId"
          :key="tab.panelId"
          class="inventory-tab-panel"
          role="tabpanel"
          :aria-labelledby="tab.tabId"
          tabindex="0"
        >
          <template v-if="activeInventoryMode === tab.mode">
            <MessageBlock v-if="isLoadingProducts" tone="empty" module="inventory">
              正在載入商品...
            </MessageBlock>

            <MessageBlock
              v-else-if="!currentActivityGroups.length"
              tone="empty"
              module="inventory"
            >
              {{ currentEmptyProductText }}
            </MessageBlock>

            <div v-else class="inventory-activity-groups">
              <InventoryActivityGroup
                v-for="group in currentActivityGroups"
                :key="getActivityCollapseKey(group)"
                :group="group"
                :panel-id="getActivityPanelId(group)"
                :collapsed="isActivityGroupCollapsed(group)"
                :columns="displayedProductColumns"
                :format-currency="formatCurrency"
                :is-sort-active="isProductSortActive"
                :get-sort-aria-sort="getProductSortAriaSort"
                :get-sort-button-label="getProductSortButtonLabel"
                :get-sort-indicator="getProductSortIndicator"
                @toggle="toggleActivityGroup(group)"
                @sort="toggleProductSort"
                @view="openProductDetail"
                @stock-in="openTransactionDialog($event, true)"
                @stock-out="openTransactionDialog($event, false)"
                @stock-history="openTransactionHistory"
              />
            </div>
          </template>
        </section>
      </PanelCard>
    </div>

    <ProductDetailDrawer
      v-if="detailProduct"
      :product="detailProduct"
      :get-product-type-name="getProductTypeName"
      :get-cost-twd="getCostTwd"
      :format-currency="formatCurrency"
      show-ordered-amount
      :has-previous="hasPreviousProduct"
      :has-next="hasNextProduct"
      :position-label="productDetailPosition"
      @close="closeProductDetail"
      @previous="showPreviousProduct"
      @next="showNextProduct"
    >
      <template #actions>
        <button
          class="drawer-action drawer-action--primary"
          type="button"
          title="進貨"
          aria-label="進貨"
          @click="stockInFromProductDetail"
        >
          <ActionIcon name="stockIn" />
        </button>
        <button class="drawer-action" type="button" title="出貨" aria-label="出貨" @click="stockOutFromProductDetail">
          <ActionIcon name="stockOut" />
        </button>
        <button
          class="drawer-action"
          type="button"
          title="異動明細"
          aria-label="異動明細"
          @click="stockHistoryFromProductDetail"
        >
          <ActionIcon name="history" />
        </button>
      </template>
    </ProductDetailDrawer>

    <ProductStockTransactionDialog
      v-if="isTransactionDialogOpen && selectedTransactionProduct"
      :product="selectedTransactionProduct"
      :in-or-out="transactionInOrOut"
      :form="transactionForm"
      :is-saving="isSavingTransaction"
      :error-message="transactionErrorMessage"
      :orders="transactionOrders"
      :is-loading-orders="isLoadingTransactionOrders"
      @close="closeTransactionDialog"
      @select-order="selectTransactionOrder"
      @submit="saveTransaction"
    />

    <ProductStockTransactionHistoryDialog
      v-if="isHistoryDialogOpen && selectedHistoryProduct"
      :product="selectedHistoryProduct"
      :transactions="transactionHistory"
      :is-loading="isLoadingHistory"
      :error-message="historyErrorMessage"
      :format-date-time="formatDateTime"
      :format-currency="formatCurrency"
      :pending-delete="pendingDeleteTransaction"
      :is-deleting="isDeletingTransaction"
      :delete-error-message="deleteErrorMessage"
      :editing-transaction="editingTransaction"
      :edit-form="editForm"
      :is-saving-edit="isSavingEdit"
      :edit-error-message="editErrorMessage"
      @close="closeTransactionHistory"
      @start-edit="startEditTransaction"
      @cancel-edit="cancelEditTransaction"
      @save-edit="saveEditTransaction"
      @request-delete="requestDeleteTransaction"
      @cancel-delete="cancelDeleteTransaction"
      @confirm-delete="confirmDeleteTransaction"
    />
  </PageShell>
</template>

<style scoped lang="scss" src="../styles/inventory.scss"></style>
