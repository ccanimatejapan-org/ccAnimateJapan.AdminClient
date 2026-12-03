// 全域錯誤彈窗用的純函式（httpClient 攔截器 → uiStore → ServerErrorDialog）。
import { formatDateTime } from '@/shared/utils/format'
// 只彈「伺服器那邊出事」的錯誤：後端 500 以上、連不到伺服器（status 0）、逾時（408）。
// 400 / 404 / 409 這類可預期的錯誤由各頁面自己顯示，不另外彈窗。

export const NETWORK_ERROR_MESSAGE = '無法連線到伺服器，請確認網路或稍後再試。'

export const isServerSideError = (status) => {
  const code = Number(status) || 0
  return code === 0 || code === 408 || code >= 500
}

// silent（背景輪詢等）與 suppressErrorDialog（呼叫端自己處理）的請求不彈窗。
export const shouldReportServerError = (error, config = {}) =>
  Boolean(error) &&
  !config?.silent &&
  !config?.suppressErrorDialog &&
  isServerSideError(error.status)

const describeRequest = (config = {}) => {
  const method = String(config?.method || 'get').toUpperCase()
  const url = String(config?.url || '').split('?')[0]
  return url ? `${method} ${url}` : ''
}

export const buildServerErrorReport = (error, config = {}, now = new Date()) => ({
  message: error?.message || '伺服器處理時發生未預期的錯誤，請稍後再試。',
  status: Number(error?.status) || 0,
  errorId: error?.responseData?.errorId || '',
  request: describeRequest(config),
  occurredAt: now.toISOString(),
})

// 同一個請求、同樣訊息只留一筆（例如畫面同時重載多個區塊都失敗），最多保留 limit 筆（新的在前）。
export const addServerErrorReport = (reports, report, limit = 5) => {
  const rest = reports.filter(
    (item) => !(item.request === report.request && item.message === report.message),
  )
  return [report, ...rest].slice(0, limit)
}

// 「複製錯誤資訊」的文字：貼給開發者時可直接用錯誤代碼查後端 log。
export const formatServerErrorReports = (reports) =>
  reports
    .map((report) =>
      [
        `訊息：${report.message}`,
        report.errorId ? `錯誤代碼：${report.errorId}` : '',
        report.status ? `狀態：${report.status}` : '',
        report.request ? `請求：${report.request}` : '',
        `時間：${formatDateTime(report.occurredAt)}`,
      ]
        .filter(Boolean)
        .join('\n'),
    )
    .join('\n\n')
