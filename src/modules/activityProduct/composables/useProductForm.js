import { computed, reactive, ref } from 'vue'
import {
  copyActivityProduct,
  createActivityProduct,
  deleteActivityProduct,
  updateActivityProduct,
} from '@/modules/activityProduct/api/activityProductApi'
import { useMultiImageUpload } from '@/shared/composables/useMultiImageUpload'
import { ALLOWED_IMAGE_TYPES } from '@/shared/constants/imageTypes'
import { appendIfValue } from '@/shared/utils/formData'
import {
  formatRequiredFieldsMessage,
  hasPositiveNumberValue,
  isBlankValue,
} from '@/shared/utils/validation'
import { mapProductFromApi, toNumber } from '@/modules/activityProduct/utils/productMapper'
import {
  buildProductPayload,
  createEmptyProductForm,
  getProductLimitError,
  getSaleRateFromProduct,
  getSpotAmountError,
  getSpotCopyAmountError,
} from '@/modules/activityProduct/utils/productForm'
import { getAdminToken } from '@/shared/stores/authSession'
import { getEnabledCodes, getSelectableCodes } from '@/shared/utils/systemCodeOptions'

const PRODUCT_IMAGE_LIMIT = 5
const PRODUCT_IMAGE_MAX_BYTES = 5 * 1024 * 1024
const ALLOWED_PRODUCT_IMAGE_TYPES = ALLOWED_IMAGE_TYPES

// Product create/edit form: owns the reactive form + the multi-image upload, validates
// (incl. the spot-activity rule: a new spot product needs an integer stock >= 1), builds the
// multipart payload, and saves / copies (updating the shared products list in place).
// Copying in a spot activity also needs an initial stock >= 1: copyProduct opens the copy
// dialog and confirmCopyProduct calls the API; pre-order copies go straight through.
// Activity context, product types, rate defaults and status/error messages are injected from the page.
export const useProductForm = ({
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
}) => {
  const emptyForm = createEmptyProductForm()
  const form = reactive(createEmptyProductForm())
  const editingProductId = ref(null)
  const isDialogOpen = ref(false)
  const isSaving = ref(false)
  const copyingProductId = ref(null)
  const copyDialogProduct = ref(null)
  const copyDialogError = ref('')
  const isDeleting = ref(false)

  const imageUpload = useMultiImageUpload({
    limit: PRODUCT_IMAGE_LIMIT,
    maxBytes: PRODUCT_IMAGE_MAX_BYTES,
    allowedTypes: ALLOWED_PRODUCT_IMAGE_TYPES,
    getExistingImageName: () => form.name || '商品圖片',
    onError: (message) => {
      errorMessage.value = message
    },
  })

  const getNormalizedRateValue = (value, fallback) => {
    const numberValue = Number(value)
    return Number.isFinite(numberValue) && numberValue > 0 ? numberValue : fallback
  }

  // 編輯時商品原本的類型；該類型已停用仍可保留（不強迫改掉），但新增 / 改選只能選啟用中的。
  const originalProductTypeId = ref(null)

  // productTypes 含已停用的（為了列表顯示名稱），表單下拉只給這份。
  const selectableProductTypes = computed(() =>
    getSelectableCodes(productTypes.value, originalProductTypeId.value),
  )

  const getDefaultProductTypeId = () => getEnabledCodes(productTypes.value)[0]?.id || emptyForm.productTypeId

  const hasSelectedProductType = computed(() =>
    selectableProductTypes.value.some((productType) => productType.id === toNumber(form.productTypeId)),
  )

  const canSaveProduct = computed(() => !isLoadingProductTypes.value && hasSelectedProductType.value)

  const validateProductForm = () => {
    const missingFields = []
    const isCreatingSpotProduct = !editingProductId.value && isSpotActivity.value

    if (isBlankValue(form.name)) missingFields.push('商品名稱')
    if (!hasPositiveNumberValue(form.japanCost)) missingFields.push('日本成本')
    if (!hasPositiveNumberValue(form.rate)) missingFields.push('成本匯率')
    if (!hasPositiveNumberValue(form.saleRate)) missingFields.push('售價匯率')
    if (!hasPositiveNumberValue(form.price)) missingFields.push('售價')
    if (!hasSelectedProductType.value) missingFields.push('商品類型')
    if (isCreatingSpotProduct && isBlankValue(form.amount)) missingFields.push('商品數量')
    if (imageUpload.imageItems.value.length === 0) missingFields.push('商品圖片')

    if (missingFields.length) {
      errorMessage.value = formatRequiredFieldsMessage(missingFields)
      return false
    }

    if (isCreatingSpotProduct) {
      const amountError = getSpotAmountError(form.amount)
      if (amountError) {
        errorMessage.value = amountError
        return false
      }
    }

    const limitError = getProductLimitError(form, {
      checkAmount: isCreatingSpotProduct,
    })
    if (limitError) {
      errorMessage.value = limitError
      return false
    }

    return true
  }

  const buildProductFormData = (productId = null) => {
    const formData = new FormData()
    const payload = buildProductPayload(form, {
      isPreOrderActivity: isPreOrderActivity.value,
      isSpotActivity: isSpotActivity.value,
      isEditing: Boolean(editingProductId.value),
    })

    appendIfValue(formData, 'id', productId)
    Object.entries(payload).forEach(([key, value]) => {
      appendIfValue(formData, key, value)
    })
    imageUpload.appendTo(formData)

    return formData
  }

  const resetForm = () => {
    imageUpload.reset()
    Object.assign(form, {
      ...emptyForm,
      rate: getNormalizedRateValue(activityRateDefaults.rate, emptyForm.rate),
      saleRate: getNormalizedRateValue(activityRateDefaults.saleRate, emptyForm.saleRate),
      productTypeId: getDefaultProductTypeId(),
    })
    editingProductId.value = null
    originalProductTypeId.value = null
  }

  const openCreateDialog = () => {
    resetForm()
    statusMessage.value = ''
    errorMessage.value = ''
    isDialogOpen.value = true
  }

  const openEditDialog = (product) => {
    resetForm()
    editingProductId.value = product.id
    originalProductTypeId.value = product.productTypeId || null
    imageUpload.existingImages.value = product.images || []
    Object.assign(form, {
      name: product.name,
      japanCost: product.japanCost,
      rate: product.rate,
      saleRate: getSaleRateFromProduct(product),
      price: product.price,
      amount: product.amount,
      isOutStock: product.isOutStock === true,
      productTypeId: product.productTypeId || getDefaultProductTypeId(),
      info: product.info || '',
    })
    statusMessage.value = ''
    errorMessage.value = ''
    isDialogOpen.value = true
  }

  const closeDialog = () => {
    isDialogOpen.value = false
    resetForm()
  }

  const saveProduct = async () => {
    if (!validateProductForm()) {
      return
    }

    if (!getAdminToken()) {
      errorMessage.value = '登入狀態已失效，請重新登入後再儲存商品。'
      return
    }

    if (!hasSelectedProductType.value) {
      errorMessage.value = '請先選擇有效的商品類型。'
      return
    }

    isSaving.value = true
    errorMessage.value = ''
    statusMessage.value = ''

    try {
      const payload = buildProductFormData(editingProductId.value)
      const response = editingProductId.value
        ? await updateActivityProduct(activityId.value, payload)
        : await createActivityProduct(activityId.value, payload)
      const savedProduct = {
        ...mapProductFromApi(response?.data, activityId.value),
        activityName: activityName.value,
        isPreOrder: selectedActivity.value?.isPreOrder === true,
      }

      if (editingProductId.value) {
        products.value = products.value.map((product) =>
          product.id === editingProductId.value ? savedProduct : product,
        )
        statusMessage.value = '編輯商品成功。'
      } else {
        products.value.unshift(savedProduct)
        statusMessage.value = '新增商品成功。'
      }

      closeDialog()
    } catch (err) {
      errorMessage.value = err.message || '儲存商品失敗。'
    } finally {
      isSaving.value = false
    }
  }

  const copyProduct = async (product) => {
    if (copyingProductId.value) return

    if (!activityId.value || !product?.id) {
      errorMessage.value = '商品資料無效，無法複製商品。'
      return
    }

    if (!getAdminToken()) {
      errorMessage.value = '登入狀態已失效，請重新登入後再複製商品。'
      return
    }

    // 現貨複製要先在視窗輸入副本的初始庫存，確認後才呼叫 API。
    if (isSpotActivity.value) {
      copyDialogProduct.value = product
      copyDialogError.value = ''
      return
    }

    await runCopy(product)
  }

  // 呼叫複製 API，成功時把副本插到列表最前面；回傳是否成功。
  // 有 payload（現貨，從複製視窗送出）時錯誤顯示在視窗內，否則（預購）顯示在頁面。
  const runCopy = async (product, payload) => {
    copyingProductId.value = product.id
    errorMessage.value = ''
    statusMessage.value = ''
    copyDialogError.value = ''

    try {
      const response = await copyActivityProduct(activityId.value, product.id, payload)
      const copiedProduct = {
        ...mapProductFromApi(response?.data, activityId.value),
        activityName: activityName.value,
        isPreOrder: selectedActivity.value?.isPreOrder === true,
      }

      products.value.unshift(copiedProduct)
      statusMessage.value = '複製商品成功。'
      return true
    } catch (err) {
      const message = err.message || '複製商品失敗。'
      if (payload) {
        copyDialogError.value = message
      } else {
        errorMessage.value = message
      }
      return false
    } finally {
      copyingProductId.value = null
    }
  }

  const confirmCopyProduct = async (amount) => {
    const product = copyDialogProduct.value
    if (!product || copyingProductId.value) return

    const amountError = getSpotCopyAmountError(amount)
    if (amountError) {
      copyDialogError.value = amountError
      return
    }

    const succeeded = await runCopy(product, { amount: Number(amount) })
    if (succeeded) {
      copyDialogProduct.value = null
    }
  }

  const closeCopyDialog = () => {
    if (copyingProductId.value) return

    copyDialogProduct.value = null
    copyDialogError.value = ''
  }

  const deleteEditingProduct = async () => {
    const productId = editingProductId.value
    if (!productId || isDeleting.value) return

    if (!activityId.value) {
      errorMessage.value = '找不到活動 ID，無法刪除商品。'
      return
    }

    if (!getAdminToken()) {
      errorMessage.value = '登入狀態已失效，請重新登入後再刪除商品。'
      return
    }

    if (typeof requestConfirm !== 'function') {
      errorMessage.value = '刪除商品未啟用確認流程。'
      return
    }

    const targetProduct = products.value.find((product) => product.id === productId) || {
      id: productId,
      name: form.name,
    }
    const confirmed = await requestConfirm(targetProduct)
    if (!confirmed) {
      return
    }

    isDeleting.value = true
    errorMessage.value = ''
    statusMessage.value = ''

    try {
      await deleteActivityProduct(activityId.value, productId)
      products.value = products.value.filter((product) => product.id !== productId)
      statusMessage.value = '刪除商品成功。'
      closeDialog()
    } catch (err) {
      errorMessage.value = err.message || '刪除商品失敗。'
    } finally {
      isDeleting.value = false
    }
  }

  return {
    form,
    editingProductId,
    isDialogOpen,
    isSaving,
    copyingProductId,
    copyDialogProduct,
    copyDialogError,
    isDeleting,
    hasSelectedProductType,
    selectableProductTypes,
    canSaveProduct,
    imageUpload,
    getDefaultProductTypeId,
    resetForm,
    openCreateDialog,
    openEditDialog,
    closeDialog,
    saveProduct,
    copyProduct,
    confirmCopyProduct,
    closeCopyDialog,
    deleteEditingProduct,
  }
}
