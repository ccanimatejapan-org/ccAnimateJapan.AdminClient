import { computed, ref, unref } from 'vue'
import {
  listProductTypes,
} from '@/modules/activityProduct/api/activityProductApi'
import { listInventoryProducts } from '@/modules/inventory/api/inventoryApi'
import { mapProductTypeFromApi } from '@/modules/activityProduct/utils/productMapper'
import { mapInventoryProductFromApi } from '@/modules/inventory/utils/inventoryProductMapper'
import {
  filterInventoryProductsByActivity,
  filterInventoryProductsByInventoryVisibility,
} from '@/modules/inventory/utils/inventoryProductGroups'
import {
  hasActiveProductFilters,
  matchesProductFilters,
} from '@/modules/activityProduct/utils/productFilters'

// Inventory loader backed by the aggregate inventory endpoint. Product types are
// still loaded separately for the filter labels and derived counts.
// activityFilterId：選填的 ref，有值時只留該活動的商品（網址 ?activityId=）。
export const useInventoryProducts = ({ searchFilters, errorMessage, activityFilterId = null }) => {
  const products = ref([])
  const productTypes = ref([])
  const isLoadingProducts = ref(false)
  const isLoadingProductTypes = ref(false)

  const loadProductTypes = async () => {
    isLoadingProductTypes.value = true

    try {
      const responseProductTypes = await listProductTypes()
      productTypes.value = responseProductTypes.map(mapProductTypeFromApi)
    } catch (err) {
      errorMessage.value = err.message || '載入商品類型失敗。'
      productTypes.value = []
    } finally {
      isLoadingProductTypes.value = false
    }
  }

  // 只採用最後一次請求的結果，避免較慢的舊回應蓋掉新資料。
  let latestProductsRequest = 0

  const fetchProducts = async ({ silent }) => {
    const request = ++latestProductsRequest
    if (!silent) isLoadingProducts.value = true
    errorMessage.value = ''

    try {
      const responseProducts = await listInventoryProducts()
      if (request !== latestProductsRequest) return
      products.value = filterInventoryProductsByInventoryVisibility(
        responseProducts.map(mapInventoryProductFromApi),
      )
    } catch (err) {
      if (request !== latestProductsRequest) return
      errorMessage.value = err.message || '載入庫存商品失敗。'
      // 背景重整失敗時保留目前的清單，只顯示錯誤訊息。
      if (!silent) products.value = []
    } finally {
      // 由最後一次請求收尾；背景重整搶先完成時也要清掉還在進行的初次載入狀態。
      if (request === latestProductsRequest) isLoadingProducts.value = false
    }
  }

  // 初次載入：清單先換成「正在載入商品...」。
  const loadProducts = () => fetchProducts({ silent: false })

  // 進出貨、修改或刪除後的重整：舊清單留在畫面上直接換資料，
  // 不卸載清單，所以捲動位置、展開狀態與目前分頁都維持原樣。
  const refreshProducts = () => fetchProducts({ silent: true })

  const filteredProducts = computed(() =>
    filterInventoryProductsByActivity(products.value, unref(activityFilterId))
      .filter((product) => matchesProductFilters(product, searchFilters)),
  )
  const hasFiltersApplied = computed(() =>
    hasActiveProductFilters(searchFilters) || Boolean(unref(activityFilterId)),
  )
  const filteredProductsCount = computed(() => filteredProducts.value.length)

  return {
    products,
    productTypes,
    isLoadingProducts,
    isLoadingProductTypes,
    loadProductTypes,
    loadProducts,
    refreshProducts,
    filteredProducts,
    hasFiltersApplied,
    filteredProductsCount,
  }
}
