import axios from 'axios'
import { clearAdminToken, getAdminToken } from '@/shared/stores/authSession'
import { syncAuthStoreFromStorage } from '@/shared/stores/authStore'
import { useUiStore } from '@/shared/stores/uiStore'
import { ApiError, unwrapApiResponse } from './apiResponse'
import {
  NETWORK_ERROR_MESSAGE,
  buildServerErrorReport,
  shouldReportServerError,
} from './serverErrorReport'

const apiBase = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:5221').replace(/\/$/, '')

// 單一請求逾時上限（2 分鐘）：涵蓋上傳大圖 / 產 PDF 等慢操作，逾時則保證解鎖遮罩。
const DEFAULT_TIMEOUT_MS = 120000

export const httpClient = axios.create({
  baseURL: apiBase,
  timeout: DEFAULT_TIMEOUT_MS,
  headers: {
    Accept: 'application/json',
    'X-Requested-With': 'XMLHttpRequest',
  },
})

// loading 計數走 uiStore（Pinia）。包 try/catch 以防極少數在 pinia 啟用前被呼叫。
const beginLoading = () => {
  try {
    useUiStore().beginLoading()
  } catch (_) {
    /* pinia 尚未啟用，略過 */
  }
}

const endLoading = () => {
  try {
    useUiStore().endLoading()
  } catch (_) {
    /* pinia 尚未啟用，略過 */
  }
}

// request：自動帶 token；FormData 讓 axios 自設 multipart boundary；非 silent 啟動 loading。
httpClient.interceptors.request.use((config) => {
  config.headers = config.headers || {}

  const token = getAdminToken()
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }

  if (config.data instanceof FormData) {
    delete config.headers['Content-Type']
  } else if (!config.headers['Content-Type']) {
    // 沿用舊 apiFetch：JSON 請求一律帶 application/json（含無 body 的 POST）。
    config.headers['Content-Type'] = 'application/json'
  }

  if (!config.silent) beginLoading()
  return config
})

let redirectingToLogin = false

// 登入失效（401 或 token 已過期，後者由 useSessionExpiryWatcher 偵測）：
// 清 token、同步 authStore、導回登入（AdminClient 是密碼 JWT、無 token 續期）。
// redirectingToLogin 防止多個請求同時 401 / 多個事件同時偵測到過期時重複導頁。
export const handleUnauthorized = async () => {
  clearAdminToken()
  syncAuthStoreFromStorage()
  if (redirectingToLogin) return
  redirectingToLogin = true
  try {
    const { default: router } = await import('@/router')
    if (router.currentRoute.value.path !== '/pages/login') {
      await router.replace('/pages/login')
    }
  } catch (_) {
    window.location.assign('/pages/login')
  } finally {
    redirectingToLogin = false
  }
}

// 伺服器端錯誤（500 以上、連不到伺服器、逾時）開全域錯誤彈窗；呼叫端照樣收到 ApiError，可在頁面上顯示。
const reportIfServerSide = (apiError, config) => {
  if (!shouldReportServerError(apiError, config)) return
  try {
    useUiStore().reportServerError(buildServerErrorReport(apiError, config))
  } catch (_) {
    /* pinia 尚未啟用，略過 */
  }
}

httpClient.interceptors.response.use(
  (response) => {
    if (!response.config?.silent) endLoading()

    // 二進位下載等需要完整 response（headers/blob）的呼叫端，用 config.raw 取回原始 response。
    if (response.config?.raw) return response

    const body = response.data

    // envelope 層級的 401
    if (
      body &&
      typeof body === 'object' &&
      Number(body.status) === 401 &&
      !response.config?.skipAuthHandling
    ) {
      handleUnauthorized()
      throw new ApiError(body.message || 'Unauthorized', 401, body)
    }

    try {
      return unwrapApiResponse(body, response.status)
    } catch (err) {
      reportIfServerSide(err, response.config)
      throw err
    }
  },
  async (error) => {
    if (!error.config?.silent) endLoading()

    // 呼叫端主動取消（AbortController）不是錯誤：原樣丟回，不彈窗。
    if (axios.isCancel(error)) throw error

    // 逾時 → 408（沿用舊行為與訊息）
    if (error.code === 'ECONNABORTED') {
      const timeoutError = new ApiError('連線逾時，請稍後再試。', 408, null)
      reportIfServerSide(timeoutError, error.config)
      throw timeoutError
    }

    const status = error.response?.status
    let data = error.response?.data
    // responseType:'blob' 的請求，錯誤回應的 body 也是 Blob → 讀成 JSON 以取出後端訊息。
    if (data instanceof Blob) {
      try {
        data = JSON.parse(await data.text())
      } catch (_) {
        data = null
      }
    }

    if (status === 401 && !error.config?.skipAuthHandling) {
      handleUnauthorized()
    }

    // 沒有 response = 根本連不到伺服器（API 沒開、網路斷、CORS 被擋）。
    const fallbackMessage = error.response ? error.message : NETWORK_ERROR_MESSAGE
    const message = data?.message || fallbackMessage || `Request failed (${status || ''})`
    const apiError = new ApiError(message, Number(data?.status) || status || 0, data)
    reportIfServerSide(apiError, error.config)
    throw apiError
  },
)

// 二進位下載（PDF 等）：解析 Content-Disposition 檔名，回傳 { blob, fileName }。
const getDownloadFileName = (headers, fallback) => {
  const disposition = headers?.['content-disposition'] || ''
  const encodedMatch = disposition.match(/filename\*=UTF-8''([^;]+)/i)
  if (encodedMatch?.[1]) {
    return decodeURIComponent(encodedMatch[1].replace(/"/g, ''))
  }
  const fileNameMatch = disposition.match(/filename="?([^"]+)"?/i)
  return fileNameMatch?.[1] || fallback
}

export const apiBlob = async (
  path,
  {
    method = 'GET',
    accept = 'application/octet-stream',
    expectContentType = '',
    fallbackFileName = 'download',
    silent = false,
    headers = {},
    ...rest
  } = {},
) => {
  const response = await httpClient.request({
    url: path,
    method,
    responseType: 'blob',
    raw: true,
    silent,
    headers: { Accept: accept, ...headers },
    ...rest,
  })

  // 回應 2xx 但內容型別不符（例如後端改回 JSON 錯誤）→ 讀出訊息並丟出（沿用舊 apiBlob 行為）。
  const contentType = response.headers?.['content-type'] || ''
  if (expectContentType && !contentType.includes(expectContentType)) {
    let data = null
    try {
      data = JSON.parse(await response.data.text())
    } catch (_) {
      data = null
    }
    const apiError = new ApiError(
      data?.message || `Request failed (${response.status})`,
      Number(data?.status) || response.status,
      data,
    )
    reportIfServerSide(apiError, response.config)
    throw apiError
  }

  return {
    blob: response.data,
    fileName: getDownloadFileName(response.headers, fallbackFileName),
  }
}

export { apiBase }
