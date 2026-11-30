import { httpClient } from '@/shared/api/httpClient'

// 首頁「今日待辦」與側欄徽章用的彙總數字。silent：背景輪詢，不顯示全域 loading 遮罩。
export const getDashboardSummary = async () => {
  const response = await httpClient.get('/api/dashboard/summary', { silent: true })
  return response?.data || null
}
