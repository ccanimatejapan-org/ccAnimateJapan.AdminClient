import { ref } from 'vue'
import {
  deleteProductStockTransaction,
  listProductStockTransactions,
} from '@/modules/inventory/api/inventoryApi'
import { describeStockTransaction } from '@/modules/inventory/utils/stockTransactionRules'

// Stock-transaction history dialog: open/load/close + state, and deleting a record from it.
// onChanged：刪除成功後呼叫（重新載入商品列表，讓庫存數字更新）；statusMessage：頁面上方的成功訊息。
export const useStockTransactionHistory = ({ onChanged, statusMessage } = {}) => {
  const selectedHistoryProduct = ref(null)
  const isHistoryDialogOpen = ref(false)
  const isLoadingHistory = ref(false)
  const transactionHistory = ref([])
  const historyErrorMessage = ref('')
  const pendingDeleteTransaction = ref(null)
  const isDeletingTransaction = ref(false)
  const deleteErrorMessage = ref('')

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

  const openTransactionHistory = async (product) => {
    selectedHistoryProduct.value = product
    isHistoryDialogOpen.value = true
    transactionHistory.value = []
    pendingDeleteTransaction.value = null
    deleteErrorMessage.value = ''
    await loadHistory(product.id)
  }

  const closeTransactionHistory = () => {
    isHistoryDialogOpen.value = false
    selectedHistoryProduct.value = null
    transactionHistory.value = []
    historyErrorMessage.value = ''
    pendingDeleteTransaction.value = null
    deleteErrorMessage.value = ''
  }

  const requestDeleteTransaction = (transaction) => {
    if (isDeletingTransaction.value) return
    pendingDeleteTransaction.value = transaction
    deleteErrorMessage.value = ''
  }

  const cancelDeleteTransaction = () => {
    if (isDeletingTransaction.value) return
    pendingDeleteTransaction.value = null
    deleteErrorMessage.value = ''
  }

  const confirmDeleteTransaction = async () => {
    const transaction = pendingDeleteTransaction.value
    const product = selectedHistoryProduct.value
    if (!transaction || !product || isDeletingTransaction.value) return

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
    openTransactionHistory,
    closeTransactionHistory,
    requestDeleteTransaction,
    cancelDeleteTransaction,
    confirmDeleteTransaction,
  }
}
