import { httpClient } from '@/shared/api/httpClient'
import { toQueryString } from '@/shared/utils/queryString'

export const createProductStockTransaction = (payload) =>
  httpClient.post('/api/product-stock-transactions', payload)

// 刪除一筆進貨 / 出貨紀錄（後端：進貨刪了會讓庫存變負數時回 409；出貨只刪紀錄，訂單出貨狀態不改回）
export const deleteProductStockTransaction = (transactionId) =>
  httpClient.post(`/api/product-stock-transactions/${transactionId}/delete`)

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
