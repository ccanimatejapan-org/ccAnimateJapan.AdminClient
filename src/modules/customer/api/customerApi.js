import { httpClient } from '@/shared/api/httpClient'
import { toQueryString } from '@/shared/utils/queryString'

const emptyPage = (page, pageSize) => ({
  page,
  pageSize,
  totalCount: 0,
  totalPages: 0,
  items: [],
  counts: { all: 0, withOrders: 0, noOrders: 0, deleted: 0 },
})

// silent：全域搜尋邊打邊查時不顯示全域 loading 遮罩。
export const listCustomers = async ({
  page = 1,
  pageSize = 30,
  keyword = '',
  status = '',
  silent = false,
} = {}) => {
  const query = toQueryString({ page, pageSize, keyword, status })
  const response = await httpClient.get(`/api/customers${query}`, { silent })
  return response?.data || emptyPage(page, pageSize)
}

export const getCustomerDetail = async (id) => {
  const response = await httpClient.get(`/api/customers/${id}`)
  return response?.data || null
}

export const deleteCustomer = async (id) => {
  const response = await httpClient.post(`/api/customers/${id}/delete`)
  return response?.data || null
}

export const restoreCustomer = async (id) => {
  const response = await httpClient.post(`/api/customers/${id}/restore`)
  return response?.data || null
}

// birthday：'yyyy-MM-dd'，空字串＝清空。回更新後的顧客列表項目。
export const setCustomerBirthday = async (id, birthday) => {
  const response = await httpClient.post(`/api/customers/${id}/birthday`, { birthday: birthday || null })
  return response?.data || null
}

// 點數餘額＋點數紀錄（新的在前）。回 { balance, page, pageSize, totalCount, totalPages, items }。
export const getCustomerPoints = async (id, { page = 1, pageSize = 30, silent = false } = {}) => {
  const query = toQueryString({ page, pageSize })
  const response = await httpClient.get(`/api/customers/${id}/points${query}`, { silent })
  return response?.data || null
}

// { delta, note }：delta ±1–99（扣點送負數）。回 { balance, ledgerId }。
export const adjustCustomerPoints = async (id, payload) => {
  const response = await httpClient.post(`/api/customers/${id}/points/adjust`, payload)
  return response?.data || null
}
