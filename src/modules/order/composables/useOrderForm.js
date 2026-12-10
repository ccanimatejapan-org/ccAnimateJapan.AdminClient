import { computed, ref } from 'vue'
import { createOrder, getOrderDetail, updateOrder } from '@/modules/order/api/orderApi'
import {
  buildCreateOrderPayload,
  buildUpdateOrderPayload,
  createEmptyOrderForm,
  createEmptyOrderItem,
  createOrderItemFromDetail,
  validateOrderForm,
} from '@/modules/order/utils/orderForm'
import { isOrderItemsLocked } from '@/modules/order/utils/orderStatuses'
import { getEnabledCodes, getSelectableCodes } from '@/shared/utils/systemCodeOptions'

export const useOrderForm = ({
  selectedActivityId,
  selectedActivityReadOnly,
  deliveryTypes,
  products,
  selectedOrder,
  errorMessage,
  isLoadingDetail,
  loadProducts = async () => {},
  refreshAfterChange,
}) => {
  const orderForm = ref(createEmptyOrderForm())
  const editingOrderId = ref(null)
  // 開啟編輯視窗時取得的訂單明細快照：視窗依「取消前的狀態」與「用了哪張券」顯示取消提示、鎖狀態、決定能不能刪。
  // 不直接用 selectedOrder：視窗開著時明細可能被重整換掉。
  const editingOrder = ref(null)
  const isOrderDialogOpen = ref(false)
  const formErrorMessage = ref('')
  const isSavingOrder = ref(false)
  // 以「開啟編輯視窗時訂單已存的狀態」判斷：預購已完成（含）之後的訂單，商品與數量唯讀。
  // 視窗內改狀態下拉不會立刻解鎖；要改商品需先調回較早的狀態並存檔，再重新開啟。
  const isItemsLocked = ref(false)
  // 訂單原本的出貨方式：即使已停用，編輯時仍可保留（後端也放行）；改成別的只能選啟用中的。
  const originalDeliveryTypeId = ref(null)
  const selectableDeliveryTypes = computed(() =>
    getSelectableCodes(deliveryTypes.value, originalDeliveryTypeId.value),
  )

  const formProductOptions = computed(() => {
    const optionsById = new Map(
      products.value.map((product) => [Number(product.productId), product]),
    )

    ;(selectedOrder.value?.items || []).forEach((item) => {
      const productId = Number(item.productId)
      if (!optionsById.has(productId)) {
        optionsById.set(productId, {
          productId,
          name: item.name,
          price: item.price,
          amount: item.amount,
        })
      }
    })

    return Array.from(optionsById.values())
  })

  const openCreateOrder = () => {
    if (!selectedActivityId.value) {
      errorMessage.value = '請先選擇活動'
      return
    }

    if (selectedActivityReadOnly.value) {
      errorMessage.value = '此活動非進行中，無法新增訂單'
      return
    }

    editingOrderId.value = null
    editingOrder.value = null
    isItemsLocked.value = false
    selectedOrder.value = null
    orderForm.value = createEmptyOrderForm()
    originalDeliveryTypeId.value = null
    orderForm.value.deliveryTypeId = getEnabledCodes(deliveryTypes.value)[0]?.id || ''
    formErrorMessage.value = ''
    isOrderDialogOpen.value = true
  }

  const openEditOrder = async (order) => {
    isLoadingDetail.value = true
    formErrorMessage.value = ''
    errorMessage.value = ''

    try {
      // 商品選項只有編輯視窗要用，所以在打開視窗時才取（與訂單明細同時發出，視窗顯示時已備妥）。
      const [detail] = await Promise.all([getOrderDetail(order.id), loadProducts()])
      selectedOrder.value = detail
      editingOrderId.value = detail.id
      editingOrder.value = detail
      isItemsLocked.value = isOrderItemsLocked(detail.orderStatus)
      originalDeliveryTypeId.value = detail.deliveryType?.id || null
      orderForm.value = {
        subscriberName: detail.subscriberName || '',
        subscriberEmail: detail.subscriberEmail || '',
        subscriberBank: detail.subscriberBank || '',
        deliveryTypeId: detail.deliveryType?.id || '',
        orderStatus: detail.orderStatus || 1,
        paymentStatus: detail.paymentStatus || 1,
        shippingFee: detail.shippingFee || 0,
        shippingPaymentStatus: detail.shippingPaymentStatus || 0,
        items: (detail.items || []).map(createOrderItemFromDetail),
      }
      if (orderForm.value.items.length === 0) {
        orderForm.value.items = [createEmptyOrderItem()]
      }
      isOrderDialogOpen.value = true
    } catch (err) {
      errorMessage.value = err?.message || '訂單明細載入失敗'
    } finally {
      isLoadingDetail.value = false
    }
  }

  const closeOrderDialog = () => {
    isOrderDialogOpen.value = false
    formErrorMessage.value = ''
  }

  const addOrderItem = () => {
    if (isItemsLocked.value) return
    orderForm.value.items.push(createEmptyOrderItem())
  }

  const removeOrderItem = (index) => {
    if (isItemsLocked.value) return
    if (orderForm.value.items.length <= 1) return
    orderForm.value.items.splice(index, 1)
  }

  // 儲存成功後立刻重整（refreshAfterChange 由頁面傳入：活動列表、商品、訂單、明細與未處理計數）；
  // 重整期間 isSavingOrder 維持 true，儲存按鈕不會被重複觸發。
  const submitOrderForm = async () => {
    if (isSavingOrder.value) return

    const validationError = validateOrderForm(orderForm.value, {
      isEdit: Boolean(editingOrderId.value),
      activityId: selectedActivityId.value,
    })
    if (validationError) {
      formErrorMessage.value = validationError
      return
    }

    isSavingOrder.value = true
    formErrorMessage.value = ''

    try {
      let savedOrder

      try {
        savedOrder = editingOrderId.value
          ? await updateOrder(editingOrderId.value, buildUpdateOrderPayload(orderForm.value, selectedActivityId.value))
          : await createOrder(buildCreateOrderPayload(orderForm.value, selectedActivityId.value))
      } catch (err) {
        formErrorMessage.value = err?.message || '訂單儲存失敗'
        return
      }

      closeOrderDialog()
      selectedOrder.value = savedOrder
      await refreshAfterChange()
    } finally {
      isSavingOrder.value = false
    }
  }

  return {
    orderForm,
    editingOrderId,
    editingOrder,
    isOrderDialogOpen,
    formErrorMessage,
    isSavingOrder,
    isItemsLocked,
    formProductOptions,
    selectableDeliveryTypes,
    openCreateOrder,
    openEditOrder,
    closeOrderDialog,
    addOrderItem,
    removeOrderItem,
    submitOrderForm,
  }
}
