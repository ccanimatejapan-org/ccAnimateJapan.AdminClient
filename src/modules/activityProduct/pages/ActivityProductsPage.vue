<script setup>
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { getActivityById } from '@/modules/activity/api/activityApi'
import {
  downloadActivityProductsPdf,
  listActivityProducts,
  listProductTypes,
} from '@/modules/activityProduct/api/activityProductApi'
import CountBadge from '@/shared/components/CountBadge.vue'
import PageShell from '@/shared/components/PageShell.vue'
import PanelCard from '@/shared/components/PanelCard.vue'
import CustomSelect from '@/shared/components/CustomSelect.vue'
import ProductFormDialog from '@/modules/activityProduct/components/ProductFormDialog.vue'
import ProductDeleteConfirmDialog from '@/modules/activityProduct/components/ProductDeleteConfirmDialog.vue'
import ProductCopyDialog from '@/modules/activityProduct/components/ProductCopyDialog.vue'
import ProductImportDialog from '@/modules/activityProduct/components/ProductImportDialog.vue'
import ActivitySectionTabs from '@/modules/activityProduct/components/ActivitySectionTabs.vue'
import ProductTable from '@/shared/components/ProductTable.vue'
import ProductDetailDrawer from '@/shared/components/ProductDetailDrawer.vue'
import ActionIcon from '@/shared/components/ActionIcon.vue'
import AppButton from '@/shared/components/AppButton.vue'
import AppBreadcrumbs from '@/shared/components/AppBreadcrumbs.vue'
import MessageBlock from '@/shared/components/MessageBlock.vue'
import { ROUTE_NAMES } from '@/shared/constants/routes'
import { useTableSort } from '@/shared/composables/useTableSort'
import { useTablePagination } from '@/shared/composables/useTablePagination'
import { useDetailDrawer } from '@/shared/composables/useDetailDrawer'
import { useConfirmDialog } from '@/shared/composables/useConfirmDialog'
import { useDialogScrollLock } from '@/shared/composables/useDialogScrollLock'
import { useColumnPreferences } from '@/shared/composables/useColumnPreferences'
import ColumnPicker from '@/shared/components/ColumnPicker.vue'
import { useActivityRateDefaults } from '@/modules/activityProduct/composables/useActivityRateDefaults'
import { useProductForm } from '@/modules/activityProduct/composables/useProductForm'
import { getAdminToken } from '@/shared/stores/authSession'
import { stripHtml } from '@/shared/utils/html'
import { formatCodeOptionLabel } from '@/shared/utils/systemCodeOptions'
import { triggerBlobDownload } from '@/shared/utils/download'
import { IMPORT_OUTCOME_UNKNOWN_MESSAGE } from '@/modules/activityProduct/utils/productImport'
import {
  PRODUCT_STOCK_FILTERS,
  createEmptyProductFilters,
  hasActiveProductFilters,
  matchesProductFilters,
} from '@/modules/activityProduct/utils/productFilters'
import {
  mapProductFromApi,
  mapProductTypeFromApi,
  toNumber,
} from '@/modules/activityProduct/utils/productMapper'
import { createProductTableColumns } from '@/modules/activityProduct/utils/productTableColumns'
import { createProductTypeNameGetter, getCostTwd } from '@/modules/activityProduct/utils/productPricing'
import { NAV_ICON_PATHS } from '@/shared/constants/navigation'

const route = useRoute()

const activityId = computed(() => Number(route.params.activityId))
const selectedActivity = ref(null)
const activityName = computed(() => selectedActivity.value?.name || `活動 #${activityId.value || '-'}`)
const activityKindText = computed(() =>
  selectedActivity.value ? (selectedActivity.value.isPreOrder ? '預購' : '現貨') : '',
)
const isSpotActivity = computed(() => selectedActivity.value?.isPreOrder === false)
const isPreOrderActivity = computed(() => selectedActivity.value?.isPreOrder === true)

const breadcrumbItems = computed(() => [
  { label: '首頁', to: { name: ROUTE_NAMES.DASHBOARD } },
  { label: '活動與商品', to: { name: ROUTE_NAMES.ACTIVITY } },
  { label: `${activityName.value}・商品管理` },
])

const products = ref([])
const isLoading = ref(false)
const isDownloadingPdf = ref(false)
const productTypes = ref([])
const isLoadingProductTypes = ref(false)
const productTypeErrorMessage = ref('')
const statusMessage = ref('')
const errorMessage = ref('')
const openFilterSelectKey = ref('')

const pageSizeOptions = [30, 50, 100]
const searchFilters = reactive(createEmptyProductFilters())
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

const { activityRateDefaults, loadActivityRateDefaults } = useActivityRateDefaults(activityId)

const {
  isConfirmDialogOpen: isDeleteConfirmDialogOpen,
  pendingConfirmTarget: pendingDeleteProduct,
  requestConfirm,
  resolveConfirm: resolveDeleteConfirm,
} = useConfirmDialog()

const {
  form,
  editingProductId,
  isDialogOpen,
  isSaving,
  isDeleting,
  copyingProductId,
  copyDialogProduct,
  copyDialogError,
  canSaveProduct,
  hasSelectedProductType,
  selectableProductTypes,
  imageUpload,
  getDefaultProductTypeId,
  openCreateDialog,
  openEditDialog,
  closeDialog,
  saveProduct,
  copyProduct,
  confirmCopyProduct,
  closeCopyDialog,
  deleteEditingProduct,
} = useProductForm({
  activityId,
  activityName,
  selectedActivity,
  isSpotActivity,
  isPreOrderActivity,
  productTypes,
  isLoadingProductTypes,
  activityRateDefaults,
  products,
  statusMessage,
  errorMessage,
  requestConfirm,
})

const {
  imageItems: productImageItems,
  remainingSlots: remainingProductImageSlots,
  limit: productImageLimit,
  handleChange: handleProductImageChange,
  removeExisting: removeExistingProductImage,
  removeNew: removeNewProductImage,
} = imageUpload

const isImportDialogOpen = ref(false)

const openImportDialog = () => {
  statusMessage.value = ''
  errorMessage.value = ''
  isImportDialogOpen.value = true
}

// 匯入成功時視窗仍停在結果頁，先在背景重新載入列表；使用者按「完成」才關閉。
const handleProductsImported = async (result) => {
  statusMessage.value = `已批次匯入 ${result.createdCount} 個商品、${result.imageCount} 張圖片。`
  await loadProducts()
}

// 匯入逾時或斷線、不知道商品有沒有寫入：重新載入列表讓使用者確認，並留下提醒，不讓他直接重送。
const handleImportOutcomeUnknown = async () => {
  statusMessage.value = ''
  await loadProducts()
  const loadError = errorMessage.value
  errorMessage.value = loadError
    ? `${IMPORT_OUTCOME_UNKNOWN_MESSAGE}商品列表也重新載入失敗：${loadError}`
    : IMPORT_OUTCOME_UNKNOWN_MESSAGE
}

const formatCurrency = (value, prefix) => `${prefix} ${toNumber(value).toLocaleString()}`

const getProductTypeName = createProductTypeNameGetter(productTypes)

const productTableColumns = createProductTableColumns({
  getProductTypeName,
  getCostTwd,
  stripHtml,
})

// 「欄位」選單自選的顯示欄位（記在瀏覽器）；排序仍用 productTableColumns
const {
  columns: displayedProductColumns,
  columnOptions: productColumnOptions,
  hasCustomColumns: hasCustomProductColumns,
  setColumnVisible: setProductColumnVisible,
  resetColumns: resetProductColumns,
} = useColumnPreferences('cc-admin:columns:activity-products', productTableColumns)

const filteredProducts = computed(() =>
  products.value.filter((product) => matchesProductFilters(product, searchFilters)),
)

const {
  sortedItems: sortedProducts,
  isSortActive: isProductSortActive,
  toggleSort: toggleProductSort,
  getSortAriaSort: getProductSortAriaSort,
  getSortButtonLabel: getProductSortButtonLabel,
  getSortIndicator: getProductSortIndicator,
} = useTableSort(filteredProducts, productTableColumns, {
  key: 'updatedAt',
  direction: 'desc',
})

// 點商品名稱開詳細資料；上一筆 / 下一筆依目前篩選 + 排序後的完整清單（可跨頁）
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
} = useDetailDrawer(sortedProducts)

// 抽屜裡的按鈕：先關抽屜再開表單 / 複製視窗，避免兩層疊在一起
const editFromProductDetail = () => {
  const product = detailProduct.value
  closeProductDetail()
  if (product) openEditDialog(product)
}
const copyFromProductDetail = () => {
  const product = detailProduct.value
  closeProductDetail()
  if (product) copyProduct(product)
}

const isAnyDialogOpen = computed(
  () =>
    isDialogOpen.value ||
    isProductDetailOpen.value ||
    isDeleteConfirmDialogOpen.value ||
    isImportDialogOpen.value ||
    Boolean(copyDialogProduct.value),
)
useDialogScrollLock(isAnyDialogOpen)

const hasFiltersApplied = computed(() => hasActiveProductFilters(searchFilters))
const filteredProductsCount = computed(() => filteredProducts.value.length)
const totalProductsLabel = computed(() =>
  hasFiltersApplied.value
    ? `${filteredProductsCount.value} / ${products.value.length} 筆`
    : `共 ${products.value.length} 筆`,
)

const {
  page,
  pageSize,
  totalPages,
  paginatedItems: paginatedProducts,
  goToPreviousPage,
  goToNextPage,
} = useTablePagination(sortedProducts, { pageSizeOptions })

const paginationSummary = computed(() => {
  if (!sortedProducts.value.length) return '目前沒有符合條件的商品'

  const start = (page.value - 1) * pageSize.value + 1
  const end = Math.min(start + pageSize.value - 1, sortedProducts.value.length)
  return `顯示 ${start}-${end} 筆，共 ${sortedProducts.value.length} 筆`
})

const selectPageSize = (size) => {
  pageSize.value = Number(size)
  openFilterSelectKey.value = ''
}

const isFilterSelectOpen = (key) => openFilterSelectKey.value === key

const toggleFilterSelect = (key, disabled = false) => {
  if (disabled) return

  openFilterSelectKey.value = isFilterSelectOpen(key) ? '' : key
}

const isFilterValueSelected = (key, value) =>
  searchFilters[key].some((selectedValue) => String(selectedValue) === String(value))

const toggleFilterValue = (key, value) => {
  if (isFilterValueSelected(key, value)) {
    searchFilters[key] = searchFilters[key].filter(
      (selectedValue) => String(selectedValue) !== String(value),
    )
    return
  }

  searchFilters[key] = [...searchFilters[key], value]
}

const clearFilterValue = (key) => {
  searchFilters[key] = []
}

const getSelectedFilterLabel = (key, options, placeholder) => {
  const selectedValues = searchFilters[key].map(String)
  if (!selectedValues.length) return placeholder

  const selectedLabels = options
    .filter((option) => selectedValues.includes(String(option.value)))
    .map((option) => option.label || `#${option.value}`)

  if (selectedLabels.length <= 2) {
    return selectedLabels.join('、')
  }

  return `已選擇 ${selectedLabels.length} 項`
}

const getFilterProductTypeLabel = () => {
  if (isLoadingProductTypes.value) return '載入商品類型中...'

  return getSelectedFilterLabel(
    'productTypeIds',
    productTypes.value.map((productType) => ({
      value: productType.id,
      label: formatCodeOptionLabel(productType),
    })),
    '選擇商品類型',
  )
}

const getFilterStockStatusLabel = () =>
  getSelectedFilterLabel('stockStatuses', productStockOptions, '選擇庫存狀態')

const clearSearchFilters = () => {
  Object.assign(searchFilters, createEmptyProductFilters())
  openFilterSelectKey.value = ''
  page.value = 1
}

const loadActivity = async () => {
  if (!activityId.value || !getAdminToken()) {
    selectedActivity.value = null
    return
  }

  try {
    selectedActivity.value = await getActivityById(activityId.value)
  } catch {
    selectedActivity.value = null
  }
}

const loadProductTypes = async () => {
  if (!getAdminToken()) {
    productTypes.value = []
    productTypeErrorMessage.value = '登入狀態已失效，請重新登入後再載入商品類型。'
    return
  }

  isLoadingProductTypes.value = true
  productTypeErrorMessage.value = ''

  try {
    const responseProductTypes = await listProductTypes()
    productTypes.value = responseProductTypes.map(mapProductTypeFromApi)

    // 目前選的類型不在可選清單（不存在或已停用）時，改回第一個啟用中的類型
    if (!hasSelectedProductType.value) {
      form.productTypeId = getDefaultProductTypeId()
    }
  } catch (err) {
    productTypes.value = []
    productTypeErrorMessage.value = err.message || '載入商品類型失敗。'
  } finally {
    isLoadingProductTypes.value = false
  }
}

const loadProducts = async () => {
  if (!activityId.value) {
    errorMessage.value = '找不到活動 ID，無法載入商品。'
    return
  }

  if (!getAdminToken()) {
    errorMessage.value = '登入狀態已失效，請重新登入後再管理商品。'
    return
  }

  isLoading.value = true
  errorMessage.value = ''

  try {
    const responseProducts = await listActivityProducts(activityId.value)
    products.value = responseProducts.map((product) => ({
      ...mapProductFromApi(product, activityId.value),
      activityName: activityName.value,
      isPreOrder: selectedActivity.value?.isPreOrder === true,
    }))
  } catch (err) {
    errorMessage.value = err.message || '載入商品失敗。'
  } finally {
    isLoading.value = false
  }
}

const downloadProductsPdf = async () => {
  if (!activityId.value) {
    errorMessage.value = '活動 ID 無效，無法下載商品 PDF。'
    return
  }

  if (!getAdminToken()) {
    errorMessage.value = '請先登入後台，再下載商品 PDF。'
    return
  }

  isDownloadingPdf.value = true
  errorMessage.value = ''
  statusMessage.value = ''

  try {
    const { blob, fileName } = await downloadActivityProductsPdf(activityId.value)
    triggerBlobDownload(blob, fileName)
    statusMessage.value = '商品 PDF 已開始下載。'
  } catch (err) {
    errorMessage.value = err.message || '下載商品 PDF 失敗。'
  } finally {
    isDownloadingPdf.value = false
  }
}

const loadPage = async () => {
  await loadActivity()
  await Promise.all([loadProductTypes(), loadProducts()])
}

onMounted(async () => {
  loadActivityRateDefaults()
  await loadPage()
})

watch(activityId, async () => {
  loadActivityRateDefaults()
  products.value = []
  statusMessage.value = ''
  errorMessage.value = ''
  productTypeErrorMessage.value = ''
  clearSearchFilters()
  closeDialog()
  isImportDialogOpen.value = false
  await loadPage()
})

watch(
  searchFilters,
  () => {
    page.value = 1
  },
  { deep: true },
)
</script>

<template>
  <PageShell class="activity-management-page">
    <MessageBlock v-if="statusMessage" tone="success" module="product">{{ statusMessage }}</MessageBlock>
    <MessageBlock v-if="errorMessage && !isDialogOpen">{{ errorMessage }}</MessageBlock>

    <!-- 麵包屑用路由組出上層連結，不依賴瀏覽器上一頁（從書籤 / 新分頁進來也回得去） -->
    <AppBreadcrumbs :items="breadcrumbItems" />

    <ActivitySectionTabs
      v-if="activityId"
      :activity-id="activityId"
      :product-count="isLoading ? null : products.length"
    />

    <PanelCard accent>
      <div class="activity-panel-heading">
        <div class="activity-page-title">
          <div class="activity-page-meta">
            <p class="activity-page-copy">{{ activityName }} 的商品資料</p>
            <span
              v-if="selectedActivity"
              class="activity-kind-badge"
              :class="{ 'activity-kind-badge--preorder': selectedActivity?.isPreOrder }"
            >
              {{ activityKindText }}
            </span>
          </div>
          <div class="activity-title-row">
            <div class="activity-rate-defaults" aria-label="商品預設匯率設定">
              <label class="activity-rate-field">
                <span>成本匯率</span>
                <input
                  v-model.number="activityRateDefaults.rate"
                  min="0"
                  step="0.0001"
                  type="number"
                />
              </label>
              <label class="activity-rate-field">
                <span>售價匯率</span>
                <input
                  v-model.number="activityRateDefaults.saleRate"
                  min="0"
                  step="0.0001"
                  type="number"
                />
              </label>
            </div>
            <span class="management-title-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24">
                <path v-for="path in NAV_ICON_PATHS.inventory" :key="path" :d="path" />
              </svg>
            </span>
            <h1>商品管理</h1>
          </div>
        </div>

        <!-- 按鈕只放圖示（名稱在滑過提示）；主要動作「新增商品」實心（商品綠）放最右邊 -->
        <div class="activity-panel-actions">
          <CountBadge tone="product">{{ totalProductsLabel }}</CountBadge>
          <AppButton
            pill
            icon="download"
            :label="isDownloadingPdf ? 'PDF 下載中…' : '下載 PDF'"
            :disabled="isDownloadingPdf"
            :aria-busy="isDownloadingPdf"
            @click="downloadProductsPdf"
          />
          <AppButton v-if="isPreOrderActivity" pill icon="upload" label="批次匯入" @click="openImportDialog" />
          <AppButton
            pill
            elevated
            variant="primary"
            class="product-create-button"
            icon="plus"
            label="新增商品"
            @click="openCreateDialog"
          />
        </div>
      </div>

      <section class="activity-filter-panel" aria-label="商品搜尋條件">
        <div class="activity-filter-grid">
          <label class="activity-filter-field">
            <span>商品名稱</span>
            <input
              v-model.trim="searchFilters.name"
              type="text"
              placeholder="輸入商品名稱搜尋"
            />
          </label>

          <div class="activity-filter-field">
            <span>商品類型</span>
            <CustomSelect
              tone="product"
              :label="getFilterProductTypeLabel()"
              :open="isFilterSelectOpen('productTypeIds')"
              :disabled="isLoadingProductTypes"
              @toggle="toggleFilterSelect('productTypeIds', isLoadingProductTypes)"
            >
              <button class="custom-select-option custom-select-option--action" type="button" @click="clearFilterValue('productTypeIds')">
                清除商品類型
              </button>
              <label
                v-for="productType in productTypes"
                :key="productType.id"
                class="custom-select-option custom-select-checkbox-option"
                :class="{ 'is-selected': isFilterValueSelected('productTypeIds', productType.id) }"
              >
                <input
                  :checked="isFilterValueSelected('productTypeIds', productType.id)"
                  type="checkbox"
                  @change="toggleFilterValue('productTypeIds', productType.id)"
                />
                <span>{{ formatCodeOptionLabel(productType) }}</span>
              </label>
            </CustomSelect>
          </div>

          <div class="activity-filter-field">
            <span>庫存狀態</span>
            <CustomSelect
              tone="product"
              :label="getFilterStockStatusLabel()"
              :open="isFilterSelectOpen('stockStatuses')"
              @toggle="toggleFilterSelect('stockStatuses')"
            >
              <button class="custom-select-option custom-select-option--action" type="button" @click="clearFilterValue('stockStatuses')">
                清除庫存狀態
              </button>
              <label
                v-for="stockOption in productStockOptions"
                :key="stockOption.value"
                class="custom-select-option custom-select-checkbox-option"
                :class="{ 'is-selected': isFilterValueSelected('stockStatuses', stockOption.value) }"
              >
                <input
                  :checked="isFilterValueSelected('stockStatuses', stockOption.value)"
                  type="checkbox"
                  @change="toggleFilterValue('stockStatuses', stockOption.value)"
                />
                <span>{{ stockOption.label }}</span>
              </label>
            </CustomSelect>
          </div>
        </div>

        <div class="activity-filter-actions">
          <div class="activity-filter-summary">
            {{ hasFiltersApplied ? `目前顯示 ${filteredProductsCount} 筆` : '顯示全部商品' }}
          </div>
          <ColumnPicker
            :options="productColumnOptions"
            :has-custom="hasCustomProductColumns"
            accent="#277867"
            label="商品列表顯示欄位"
            @toggle="setProductColumnVisible"
            @reset="resetProductColumns"
          />
          <AppButton v-if="hasFiltersApplied" pill icon="filterReset" label="清除篩選" @click="clearSearchFilters" />
        </div>
      </section>

      <ProductTable
        tone="product"
        :products="paginatedProducts"
        :columns="displayedProductColumns"
        :is-loading="isLoading"
        :format-currency="formatCurrency"
        :is-sort-active="isProductSortActive"
        :get-sort-aria-sort="getProductSortAriaSort"
        :get-sort-button-label="getProductSortButtonLabel"
        :get-sort-indicator="getProductSortIndicator"
        @sort="toggleProductSort"
        @view="openProductDetail"
        @edit="openEditDialog"
        @copy="copyProduct"
      />

      <div class="activity-pagination" aria-label="商品分頁">
        <div class="activity-pagination-summary">{{ paginationSummary }}</div>

        <div class="activity-pagination-actions">
          <div class="activity-page-size">
            <span>每頁</span>
            <CustomSelect
              tone="product"
              :label="String(pageSize)"
              :open="isFilterSelectOpen('pageSize')"
              @toggle="toggleFilterSelect('pageSize')"
            >
              <button
                v-for="size in pageSizeOptions"
                :key="size"
                class="custom-select-option"
                type="button"
                @click="selectPageSize(size)"
              >
                {{ size }}
              </button>
            </CustomSelect>
          </div>

          <AppButton
            pill
            icon="chevronLeft"
            label="上一頁"
            :class="{ 'is-unavailable': page <= 1 }"
            :disabled="page <= 1"
            @click="goToPreviousPage"
          />
          <span class="activity-page-indicator">{{ page }} / {{ totalPages }}</span>
          <AppButton
            pill
            icon="chevronRight"
            label="下一頁"
            :class="{ 'is-unavailable': page >= totalPages }"
            :disabled="page >= totalPages"
            @click="goToNextPage"
          />
        </div>
      </div>
    </PanelCard>

    <ProductFormDialog
      v-if="isDialogOpen"
      :form="form"
      :editing-product-id="editingProductId"
      :is-saving="isSaving"
      :is-deleting="isDeleting"
      :error-message="errorMessage"
      :product-type-error-message="productTypeErrorMessage"
      :product-types="selectableProductTypes"
      :is-loading-product-types="isLoadingProductTypes"
      :can-submit="canSaveProduct"
      :product-images="productImageItems"
      :remaining-image-slots="remainingProductImageSlots"
      :image-limit="productImageLimit"
      :is-spot-activity="isSpotActivity"
      :is-pre-order-activity="isPreOrderActivity"
      @close="closeDialog"
      @submit="saveProduct"
      @delete="deleteEditingProduct"
      @image-change="handleProductImageChange"
      @remove-existing-image="removeExistingProductImage"
      @remove-new-image="removeNewProductImage"
    />

    <ProductImportDialog
      v-if="isImportDialogOpen"
      :activity-id="activityId"
      :activity-name="activityName"
      :activity-rate-defaults="activityRateDefaults"
      @close="isImportDialogOpen = false"
      @imported="handleProductsImported"
      @outcome-unknown="handleImportOutcomeUnknown"
    />

    <ProductDeleteConfirmDialog
      v-if="isDeleteConfirmDialogOpen"
      :product="pendingDeleteProduct"
      :is-deleting="isDeleting"
      @close="resolveDeleteConfirm(false)"
      @confirm="resolveDeleteConfirm(true)"
    />

    <ProductCopyDialog
      v-if="copyDialogProduct"
      :product="copyDialogProduct"
      :is-copying="Boolean(copyingProductId)"
      :error-message="copyDialogError"
      @close="closeCopyDialog"
      @confirm="confirmCopyProduct"
    />

    <ProductDetailDrawer
      v-if="detailProduct"
      :product="detailProduct"
      :get-product-type-name="getProductTypeName"
      :get-cost-twd="getCostTwd"
      :format-currency="formatCurrency"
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
          title="編輯商品"
          aria-label="編輯商品"
          @click="editFromProductDetail"
        >
          <ActionIcon name="edit" />
        </button>
        <button class="drawer-action" type="button" title="複製商品" aria-label="複製商品" @click="copyFromProductDetail">
          <ActionIcon name="copy" />
        </button>
      </template>
    </ProductDetailDrawer>
  </PageShell>
</template>

<style scoped lang="scss" src="../styles/activity-products.scss"></style>
