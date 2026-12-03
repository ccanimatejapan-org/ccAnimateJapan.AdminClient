import { httpClient } from '@/shared/api/httpClient'
import { toQueryString } from '@/shared/utils/queryString'

export const createProductStockTransaction = (payload) =>
  httpClient.post('/api/product-stock-transactions', payload)

// 刪除一筆進貨 / 出貨紀錄（後端：進貨刪了會讓庫存變負數時回 409；出貨只刪紀錄，訂單出貨狀態不改回）
export const deleteProductStockTransaction = (transactionId) =>
  httpClient.post(`/api/product-stock-transactions/${transactionId}/delete`)

// 修改一筆紀錄（進貨：{ amount, unitCost }；出貨：{ unitPrice }，數量與訂單綁定不能改）。
// 進貨數量改小會讓庫存變負數時後端回 409。
export const updateProductStockTransaction = async (transactionId, payload) => {
  const response = await httpClient.post(`/api/product-stock-transactions/${transactionId}/update`, payload)
  return response?.data
}

export const listInventoryProducts = async () => {
  const response = await httpClient.get('/api/product-stock-transactions/inventory-products')
  return response?.data || []
}

export const listProductStockTransactions = async (productId) => {
  const query = toQueryString({ productId })
  const response = await httpClient.get(`/api/product-stock-transactions${query}`)
  return response?.data || []
}

export const listShippableProductOrders = async (productId) => {
  const response = await httpClient.get(`/api/product-stock-transactions/products/${productId}/shippable-orders`)
  return response?.data || []
}
