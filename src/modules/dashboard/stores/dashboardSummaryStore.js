import { acceptHMRUpdate, defineStore } from 'pinia'
import { ref } from 'vue'
import { getDashboardSummary } from '@/modules/dashboard/api/dashboardApi'
import { EMPTY_DASHBOARD_SUMMARY, normalizeDashboardSummary } from '@/modules/dashboard/utils/dashboardSummary'

const POLL_INTERVAL_MS = 60_000

const createEmptySummary = () => ({ ...EMPTY_DASHBOARD_SUMMARY, activities: [], arrivalActivities: [], recentOrders: [] })

// 首頁「今日待辦」與側欄庫存 / 許願池徽章共用的彙總數字。
// 由 DefaultLayout 在掛載 / 卸載時 startPolling / stopPolling（登入中才輪詢），比照 newOrdersStore。
export const useDashboardSummaryStore = defineStore('dashboardSummary', () => {
  const summary = ref(createEmptySummary())
  // 第一次成功取得之前為 false：首頁用來分辨「載入中」與「真的沒有待辦」
  const isLoaded = ref(false)
  const loadError = ref('')

  let pollTimer = null
  let onVisibilityChange = null
  // 輪詢、分頁切回、換頁的重整可能重疊：只採用最後一次發出的回應
  let refreshToken = 0

  const refresh = async () => {
    const token = ++refreshToken
    try {
      const data = await getDashboardSummary()
      if (token !== refreshToken) return
      summary.value = normalizeDashboardSummary(data)
      isLoaded.value = true
      loadError.value = ''
    } catch (error) {
      if (token !== refreshToken) return
      // 靜默失敗：保留前一次數字，不打斷後台操作；首頁顯示錯誤提示
      loadError.value = error?.message || '待辦資料載入失敗'
      console.error('[dashboardSummary] 更新待辦數字失敗', error)
    }
  }

  const startPolling = () => {
    if (pollTimer) return
    refresh()
    pollTimer = setInterval(refresh, POLL_INTERVAL_MS)
    onVisibilityChange = () => {
      if (document.visibilityState === 'visible') refresh()
    }
    document.addEventListener('visibilitychange', onVisibilityChange)
  }

  const stopPolling = () => {
    if (pollTimer) {
      clearInterval(pollTimer)
      pollTimer = null
    }
    if (onVisibilityChange) {
      document.removeEventListener('visibilitychange', onVisibilityChange)
      onVisibilityChange = null
    }
    // 讓還在途中的重整作廢，避免登出 / 卸載後晚到的回應又把數字填回來
    refreshToken += 1
    summary.value = createEmptySummary()
    isLoaded.value = false
    loadError.value = ''
  }

  return { summary, isLoaded, loadError, refresh, startPolling, stopPolling }
})

if (import.meta.hot) {
  import.meta.hot.accept(acceptHMRUpdate(useDashboardSummaryStore, import.meta.hot))
}
