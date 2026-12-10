import { POINT_LEDGER_REASON, getPointLedgerReasonLabel } from '@/shared/constants/pointLedger'

// 後台手動調整點數（畫面 A4-1）與顧客詳情的點數紀錄。
// 檢查與訊息鏡像 AdminAPI Application/Points/PointRules（後端在點數鎖裡會再算一次餘額，是最後一道）。

export const POINT_ADJUST_LIMITS = Object.freeze({
  MAX_AMOUNT: 99,
  NOTE_MAX_LENGTH: 200,
})

export const POINT_ADJUST_DIRECTION = Object.freeze({
  ADD: 'add',
  DEDUCT: 'deduct',
})

// 顧客詳情一次列幾筆點數紀錄（後端上限 100）
export const CUSTOMER_POINT_LEDGER_PAGE_SIZE = 30

const countCharacters = (value) => [...String(value ?? '')].length

// 輸入框的點數 → 整數；空白或不是整數回 null。
export const parsePointAmount = (raw) => {
  const text = String(raw ?? '').trim()
  if (!/^\d+$/.test(text)) return null
  return Number(text)
}

export const toPointDelta = (direction, amount) => {
  if (!Number.isInteger(amount)) return null
  return direction === POINT_ADJUST_DIRECTION.DEDUCT ? -amount : amount
}

export const getInsufficientPointsMessage = (balance) =>
  `點數不足，最多可扣 ${Math.max(Number(balance) || 0, 0)} 點`

// 調整後的點數；點數還沒填好回 null（畫面顯示「—」）。
export const getAdjustedBalance = (balance, direction, rawAmount) => {
  const delta = toPointDelta(direction, parsePointAmount(rawAmount))
  if (delta === null || delta === 0) return null
  return (Number(balance) || 0) + delta
}

// 回第一個錯誤訊息，沒有錯回 ''。
export const validatePointAdjust = ({ balance, direction, amount, note }) => {
  const value = parsePointAmount(amount)
  if (value === null || value === 0) return '請輸入要加或扣幾點'
  if (value > POINT_ADJUST_LIMITS.MAX_AMOUNT) return `一次最多加或扣 ${POINT_ADJUST_LIMITS.MAX_AMOUNT} 點`

  const trimmedNote = String(note ?? '').trim()
  if (!trimmedNote) return '請輸入調整原因'
  if (countCharacters(trimmedNote) > POINT_ADJUST_LIMITS.NOTE_MAX_LENGTH) {
    return `調整原因最多 ${POINT_ADJUST_LIMITS.NOTE_MAX_LENGTH} 字`
  }

  if (direction === POINT_ADJUST_DIRECTION.DEDUCT && value > (Number(balance) || 0)) {
    return getInsufficientPointsMessage(balance)
  }
  return ''
}

export const buildPointAdjustPayload = ({ direction, amount, note }) => ({
  delta: toPointDelta(direction, parsePointAmount(amount)),
  note: String(note ?? '').trim(),
})

// +1 / −1 / 0（負號用全形減號，和畫面一致）
export const formatPointDelta = (delta) => {
  const value = Number(delta) || 0
  if (value > 0) return `+${value}`
  if (value < 0) return `−${Math.abs(value)}`
  return '0'
}

const formatOrder = ({ orderNo, orderId }) => {
  if (orderNo) return `訂單 ${orderNo}`
  return orderId ? `訂單 #${orderId}` : '訂單已刪除'
}

// 點數紀錄每一列的說明（原因標題放 getPointLedgerReasonLabel）。活動 / 訂單刪掉後 id 會是 null。
export const getPointLedgerDetail = (entry = {}) => {
  const activity = entry.activityName || '活動已刪除'
  const admin = entry.createdAdminName ? `（${entry.createdAdminName}）` : ''
  switch (Number(entry.reason)) {
    case POINT_LEDGER_REASON.ACTIVITY_ISSUED:
      return `${activity}${entry.createdAdminName ? `（${entry.createdAdminName} 發放）` : ''}`
    case POINT_LEDGER_REASON.REVOKED:
      return `${activity}（${formatOrder(entry)}）${Number(entry.delta) === 0 ? '．點數已用掉，沒有扣回' : ''}`
    case POINT_LEDGER_REASON.ADMIN_ADJUSTED:
      return `${entry.note || ''}${admin}`
    case POINT_LEDGER_REASON.REDEEMED:
      return [entry.couponTypeName, entry.memberCouponId ? `券 #${entry.memberCouponId}` : '']
        .filter(Boolean)
        .join('．')
    default:
      return entry.note || ''
  }
}

export const getPointLedgerTitle = (entry = {}) => getPointLedgerReasonLabel(entry.reason) || '點數異動'
