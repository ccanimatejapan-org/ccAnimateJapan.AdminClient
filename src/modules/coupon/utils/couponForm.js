import { DISCOUNT_TYPE } from '@/shared/constants/couponTypes'
import {
  addDaysToDateString,
  getTaiwanDateString,
  isBeforeTaiwanToday,
  isValidDateString,
} from '@/modules/coupon/utils/couponDisplay'

// 券種、手動發券、挑會員的前端檢查與 payload。規則與訊息鏡像 AdminAPI `Application/Coupons/CouponRules.cs`
// （後端是最後一道，改規則要兩邊一起改）。

export const COUPON_LIMITS = Object.freeze({
  NAME_MAX_LENGTH: 50,
  MAX_FIXED_AMOUNT: 100_000,
  MAX_PERCENT: 99,
  MAX_DISCOUNT_LIMIT: 100_000,
  MAX_MIN_AMOUNT: 10_000_000,
  MAX_VALID_DAYS: 3650,
  REASON_MAX_LENGTH: 200,
  LINE_MESSAGE_MAX_LENGTH: 60,
  MAX_ISSUE_RECIPIENTS: 1000,
  KEYWORD_MAX_LENGTH: 100,
})

const formatLimit = (value) => new Intl.NumberFormat('en-US').format(value)

// 字數用 code point 算（後端 Rune、DB char_length 同算法），emoji 算 1 個字。
export const countCharacters = (value) => [...String(value ?? '')].length

// 輸入框的值 → 整數；空白＝null，不是整數＝NaN（驗證時擋）。
export const parseOptionalInteger = (raw) => {
  if (raw === null || raw === undefined) return null
  const text = String(raw).trim()
  if (!text) return null
  const number = Number(text)
  return Number.isInteger(number) ? number : Number.NaN
}

const isIntegerBetween = (value, min, max) => Number.isInteger(value) && value >= min && value <= max

export const createEmptyCouponTypeForm = () => ({
  name: '',
  discountType: DISCOUNT_TYPE.FIXED_AMOUNT,
  value: '',
  maxDiscount: '',
  minAmount: '',
  validDays: '',
})

export const validateCouponTypeName = (name) => {
  const trimmed = String(name ?? '').trim()
  if (!trimmed) return '請輸入券種名稱'
  return countCharacters(trimmed) > COUPON_LIMITS.NAME_MAX_LENGTH
    ? `券種名稱最多 ${COUPON_LIMITS.NAME_MAX_LENGTH} 字`
    : ''
}

// 新增券種：回第一個錯誤訊息，沒有錯回 ''。
export const validateCouponTypeForm = (form) => {
  const nameError = validateCouponTypeName(form.name)
  if (nameError) return nameError

  const discountType = Number(form.discountType)
  if (discountType !== DISCOUNT_TYPE.FIXED_AMOUNT && discountType !== DISCOUNT_TYPE.PERCENT) {
    return '請選擇折扣方式（固定金額或百分比）'
  }

  const value = parseOptionalInteger(form.value)
  const maxDiscount = parseOptionalInteger(form.maxDiscount)
  if (discountType === DISCOUNT_TYPE.FIXED_AMOUNT) {
    if (!isIntegerBetween(value, 1, COUPON_LIMITS.MAX_FIXED_AMOUNT)) {
      return `折扣金額要是 1–${formatLimit(COUPON_LIMITS.MAX_FIXED_AMOUNT)} 元`
    }
  } else {
    if (!isIntegerBetween(value, 1, COUPON_LIMITS.MAX_PERCENT)) return '折掉的 % 要是 1–99（95 折請填 5）'
    if (maxDiscount !== null && !isIntegerBetween(maxDiscount, 1, COUPON_LIMITS.MAX_DISCOUNT_LIMIT)) {
      return `最多折多少元要是 1–${formatLimit(COUPON_LIMITS.MAX_DISCOUNT_LIMIT)} 元（不限請留空）`
    }
  }

  const minAmount = parseOptionalInteger(form.minAmount)
  if (minAmount !== null && !isIntegerBetween(minAmount, 0, COUPON_LIMITS.MAX_MIN_AMOUNT)) {
    return `使用門檻要是 0–${formatLimit(COUPON_LIMITS.MAX_MIN_AMOUNT)} 元（不填＝無門檻）`
  }

  const validDays = parseOptionalInteger(form.validDays)
  if (!isIntegerBetween(validDays, 1, COUPON_LIMITS.MAX_VALID_DAYS)) {
    return `有效天數要是 1–${formatLimit(COUPON_LIMITS.MAX_VALID_DAYS)} 天`
  }

  return ''
}

// 只有百分比券送 maxDiscount（固定金額券帶了後端會回 400）；門檻空白送 null（＝無門檻）。
export const buildCouponTypePayload = (form) => {
  const discountType = Number(form.discountType)
  return {
    name: String(form.name ?? '').trim(),
    discountType,
    value: parseOptionalInteger(form.value),
    maxDiscount: discountType === DISCOUNT_TYPE.PERCENT ? parseOptionalInteger(form.maxDiscount) : null,
    minAmount: parseOptionalInteger(form.minAmount),
    validDays: parseOptionalInteger(form.validDays),
  }
}

// 表單即時預覽用：把輸入值轉成 couponDisplay 吃的形狀；數值還不完整時回 null（不顯示預覽）。
export const toPreviewCouponType = (form) => {
  if (validateCouponTypeForm({ ...form, name: form.name?.trim() ? form.name : '預覽' })) return null
  return buildCouponTypePayload(form)
}

// 手動發券：回第一個錯誤訊息，沒有錯回 ''。
export const validateIssueForm = (form, now = new Date()) => {
  const memberCount = form.memberIds?.length || 0
  if (!memberCount) return '請至少勾選一位會員'
  if (memberCount > COUPON_LIMITS.MAX_ISSUE_RECIPIENTS) {
    return `一次最多發給 ${formatLimit(COUPON_LIMITS.MAX_ISSUE_RECIPIENTS)} 位會員`
  }
  if (!form.couponTypeId) return '請選擇券種'
  if (!isValidDateString(form.expiresOn)) return '請選擇到期日'
  if (isBeforeTaiwanToday(form.expiresOn, now)) return '到期日不能早於今天（台灣日期）'
  if (form.expiresOn > addDaysToDateString(getTaiwanDateString(now), COUPON_LIMITS.MAX_VALID_DAYS)) {
    return '到期日最多只能設到 10 年後'
  }

  const reason = String(form.reason ?? '').trim()
  if (!reason) return '請輸入發放原因'
  if (countCharacters(reason) > COUPON_LIMITS.REASON_MAX_LENGTH) {
    return `發放原因最多 ${COUPON_LIMITS.REASON_MAX_LENGTH} 字`
  }

  if (form.notifyLine && countCharacters(String(form.lineMessage ?? '').trim()) > COUPON_LIMITS.LINE_MESSAGE_MAX_LENGTH) {
    return `給顧客的一句話最多 ${COUPON_LIMITS.LINE_MESSAGE_MAX_LENGTH} 字`
  }

  return ''
}

// 不傳 LINE 通知時不送一句話；一句話空白送 null（後端也會這樣處理）。
export const buildIssuePayload = (form) => {
  const notifyLine = Boolean(form.notifyLine)
  const lineMessage = String(form.lineMessage ?? '').trim()
  return {
    memberIds: [...new Set(form.memberIds)],
    couponTypeId: Number(form.couponTypeId),
    expiresOn: form.expiresOn,
    reason: String(form.reason ?? '').trim(),
    notifyLine,
    lineMessage: notifyLine && lineMessage ? lineMessage : null,
  }
}

// 發完的提示（依有沒有勾 LINE、LINE 有沒有設定）。
export const buildIssueResultMessage = ({ issuedCount = 0, lineConfigured = false } = {}, notifyLine = true) => {
  if (!notifyLine) return `已發 ${issuedCount} 張券（沒有傳 LINE 通知）。`
  return lineConfigured
    ? `已發 ${issuedCount} 張券，LINE 通知排入發送。`
    : `已發 ${issuedCount} 張券，但 LINE 通知尚未設定，設定後會自動補送。`
}

export const createEmptyRecipientFilters = () => ({
  keyword: '',
  joinedFrom: '',
  joinedTo: '',
  birthMonth: '',
  minOrders: '',
  maxOrders: '',
})

// 挑會員的條件：回 { error, query }。query 只放有填的條件（全部空白＝列出全部未停用會員）。
export const buildRecipientQuery = (filters) => {
  const keyword = String(filters.keyword ?? '').trim()
  if (countCharacters(keyword) > COUPON_LIMITS.KEYWORD_MAX_LENGTH) {
    return { error: `搜尋文字最多 ${COUPON_LIMITS.KEYWORD_MAX_LENGTH} 字`, query: null }
  }

  const { joinedFrom, joinedTo } = filters
  if ((joinedFrom && !isValidDateString(joinedFrom)) || (joinedTo && !isValidDateString(joinedTo))) {
    return { error: '加入日期格式不正確', query: null }
  }
  if (joinedFrom && joinedTo && joinedFrom > joinedTo) {
    return { error: '加入日期的「起」不能晚於「迄」', query: null }
  }

  const birthMonth = parseOptionalInteger(filters.birthMonth)
  if (birthMonth !== null && !isIntegerBetween(birthMonth, 1, 12)) {
    return { error: '生日月份要是 1–12 月', query: null }
  }

  const minOrders = parseOptionalInteger(filters.minOrders)
  const maxOrders = parseOptionalInteger(filters.maxOrders)
  if ((minOrders !== null && !(minOrders >= 0)) || (maxOrders !== null && !(maxOrders >= 0))) {
    return { error: '下單數要是 0 以上的整數', query: null }
  }
  if (minOrders !== null && maxOrders !== null && minOrders > maxOrders) {
    return { error: '下單數的「至少」不能大於「最多」', query: null }
  }

  return {
    error: '',
    query: {
      keyword: keyword || undefined,
      joinedFrom: joinedFrom || undefined,
      joinedTo: joinedTo || undefined,
      birthMonth: birthMonth ?? undefined,
      minOrders: minOrders ?? undefined,
      maxOrders: maxOrders ?? undefined,
    },
  }
}
