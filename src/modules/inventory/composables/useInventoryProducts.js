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

  const loadProducts = async () => {
    isLoadingProducts.value = true
    errorMessage.value = ''

    try {
      const responseProducts = await listInventoryProducts()
      products.value = filterInventoryProductsByInventoryVisibility(
        responseProducts.map(mapInventoryProductFromApi),
      )
    } catch (err) {
      errorMessage.value = err.message || '載入庫存商品失敗。'
      products.value = []
    } finally {
      isLoadingProducts.value = false
    }
  }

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
    filteredProducts,
    hasFiltersApplied,
    filteredProductsCount,
  }
}
