import { reactive, ref } from 'vue'
import {
  deleteProductStockTransaction,
  listProductStockTransactions,
  updateProductStockTransaction,
} from '@/modules/inventory/api/inventoryApi'
import {
  buildStockTransactionUpdatePayload,
  createStockTransactionEditForm,
  describeStockTransaction,
  getStockTransactionEditError,
  isStockTransactionEditUnchanged,
} from '@/modules/inventory/utils/stockTransactionRules'

// Stock-transaction history dialog: open/load/close + state, and editing / deleting a record from it.
// onChanged：修改或刪除成功後呼叫（重新載入商品列表，讓庫存數字更新）；statusMessage：頁面上方的成功訊息。
// 編輯與刪除互斥：同一時間只會有一列在編輯或等待刪除確認；儲存 / 刪除進行中時不能開始另一個動作。
export const useStockTransactionHistory = ({ onChanged, statusMessage } = {}) => {
  const selectedHistoryProduct = ref(null)
  const isHistoryDialogOpen = ref(false)
  const isLoadingHistory = ref(false)
  const transactionHistory = ref([])
  const historyErrorMessage = ref('')
  const pendingDeleteTransaction = ref(null)
  const isDeletingTransaction = ref(false)
  const deleteErrorMessage = ref('')
  const editingTransaction = ref(null)
  const editForm = reactive({ amount: '', unitValue: '' })
  const isSavingEdit = ref(false)
  const editErrorMessage = ref('')

  const isBusy = () => isDeletingTransaction.value || isSavingEdit.value

  const loadHistory = async (productId) => {
    isLoadingHistory.value = true
    historyErrorMessage.value = ''
    try {
      transactionHistory.value = await listProductStockTransactions(productId)
    } catch (err) {
      historyErrorMessage.value = err.message || '載入庫存異動明細失敗。'
    } finally {
      isLoadingHistory.value = false
    }
  }

  const resetEdit = () => {
    editingTransaction.value = null
    Object.assign(editForm, { amount: '', unitValue: '' })
    editErrorMessage.value = ''
  }

  const resetDelete = () => {
    pendingDeleteTransaction.value = null
    deleteErrorMessage.value = ''
  }

  const openTransactionHistory = async (product) => {
    selectedHistoryProduct.value = product
    isHistoryDialogOpen.value = true
    transactionHistory.value = []
    resetDelete()
    resetEdit()
    await loadHistory(product.id)
  }

  const closeTransactionHistory = () => {
    isHistoryDialogOpen.value = false
    selectedHistoryProduct.value = null
    transactionHistory.value = []
    historyErrorMessage.value = ''
    resetDelete()
    resetEdit()
  }

  const startEditTransaction = (transaction) => {
    if (isBusy()) return
    resetDelete()
    editingTransaction.value = transaction
    Object.assign(editForm, createStockTransactionEditForm(transaction))
    editErrorMessage.value = ''
  }

  const cancelEditTransaction = () => {
    if (isSavingEdit.value) return
    resetEdit()
  }

  const saveEditTransaction = async () => {
    const transaction = editingTransaction.value
    const product = selectedHistoryProduct.value
    if (!transaction || !product || isBusy()) return

    if (isStockTransactionEditUnchanged(transaction, editForm)) {
      resetEdit()
      return
    }

    const validationError = getStockTransactionEditError(transaction, editForm)
    if (validationError) {
      editErrorMessage.value = validationError
      return
    }

    isSavingEdit.value = true
    editErrorMessage.value = ''
    try {
      await updateProductStockTransaction(transaction.id, buildStockTransactionUpdatePayload(transaction, editForm))
      resetEdit()
      if (statusMessage) {
        statusMessage.value = `已更新 ${product.name || `#${product.id}`} 的${transaction.inOrOut ? '進貨' : '出貨'}紀錄。`
      }
      await Promise.all([loadHistory(product.id), onChanged?.()])
    } catch (err) {
      editErrorMessage.value = err.message || '更新庫存紀錄失敗。'
    } finally {
      isSavingEdit.value = false
    }
  }

  const requestDeleteTransaction = (transaction) => {
    if (isBusy()) return
    resetEdit()
    pendingDeleteTransaction.value = transaction
    deleteErrorMessage.value = ''
  }

  const cancelDeleteTransaction = () => {
    if (isDeletingTransaction.value) return
    resetDelete()
  }

  const confirmDeleteTransaction = async () => {
    const transaction = pendingDeleteTransaction.value
    const product = selectedHistoryProduct.value
    if (!transaction || !product || isBusy()) return

    isDeletingTransaction.value = true
    deleteErrorMessage.value = ''
    try {
      await deleteProductStockTransaction(transaction.id)
      pendingDeleteTransaction.value = null
      if (statusMessage) {
        statusMessage.value = `已刪除 ${product.name || `#${product.id}`} 的${describeStockTransaction(transaction)}。`
      }
      await Promise.all([loadHistory(product.id), onChanged?.()])
    } catch (err) {
      deleteErrorMessage.value = err.message || '刪除庫存紀錄失敗。'
    } finally {
      isDeletingTransaction.value = false
    }
  }

  return {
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
  }
}
