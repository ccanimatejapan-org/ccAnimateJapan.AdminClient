import { DISCOUNT_TYPE } from '@/shared/constants/couponTypes'

// 券在畫面上的文字。和 AdminAPI `Application/Coupons/CouponDisplayText.cs`（LINE 卡片）用同一組字串與測試案例，
// 改字串要三邊（AdminAPI、AdminClient、WebClient）一起改：
//   折扣：「折 NT$100」「95 折」「95 折，最多折 NT$200」（折數＝100 − value：整十「9 折」、個位數「0.5 折」）
//   使用條件：「無門檻」「滿 NT$1,000 可用」
//   期限：「2027/02/07 前」（台灣日期）
// 日期一律用台灣時區（Asia/Taipei）算，不看電腦的時區：後端的「今天」與到期日都是台灣日期。

export const TAIPEI_TIME_ZONE = 'Asia/Taipei'

const moneyFormatter = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 })

export const formatCouponMoney = (amount) => `NT$${moneyFormatter.format(Number(amount || 0))}`

export const formatPercentOff = (value) => {
  const pay = 100 - Number(value)
  if (pay % 10 === 0) return `${pay / 10} 折`
  return pay < 10 ? `0.${pay} 折` : `${pay} 折`
}

export const formatCouponDiscount = ({ discountType, value, maxDiscount } = {}) => {
  if (Number(discountType) === DISCOUNT_TYPE.FIXED_AMOUNT) return `折 ${formatCouponMoney(value)}`

  const text = formatPercentOff(value)
  return Number(maxDiscount) > 0 ? `${text}，最多折 ${formatCouponMoney(maxDiscount)}` : text
}

export const formatCouponCondition = (minAmount) =>
  Number(minAmount) > 0 ? `滿 ${formatCouponMoney(minAmount)} 可用` : '無門檻'

// 新增券種預覽用的一句話：「滿 NT$1,000 折 NT$100」「無門檻折 NT$100」「滿 NT$500 95 折」。
export const formatCouponSummary = (couponType = {}) => {
  const discount = formatCouponDiscount(couponType)
  if (Number(couponType.minAmount) > 0) return `滿 ${formatCouponMoney(couponType.minAmount)} ${discount}`
  return Number(couponType.discountType) === DISCOUNT_TYPE.FIXED_AMOUNT ? `無門檻${discount}` : `無門檻 ${discount}`
}

// 券種下拉選單的名稱：「95 折券（無門檻，95 折，最多折 NT$200，14 天）」
export const formatCouponTypeOptionLabel = (couponType) => {
  if (!couponType) return ''
  const condition = formatCouponCondition(couponType.minAmount)
  return `${couponType.name}（${condition}，${formatCouponDiscount(couponType)}，${couponType.validDays} 天）`
}

const taipeiDateFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: TAIPEI_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

const toDate = (value) => {
  if (value === null || value === undefined || value === '') return null
  const date = value instanceof Date ? value : new Date(value)
  return Number.isNaN(date.getTime()) ? null : date
}

// 某個時間點在台灣是哪一天：'yyyy-MM-dd'（無效時回 ''）。預設＝現在。
export const getTaiwanDateString = (value = new Date()) => {
  const date = toDate(value)
  if (!date) return ''
  const parts = Object.fromEntries(
    taipeiDateFormatter.formatToParts(date).map((part) => [part.type, part.value]),
  )
  return `${parts.year}-${parts.month}-${parts.day}`
}

const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/

// 'yyyy-MM-dd' 是不是真的存在的日期（2 月 30 日不算）。
export const isValidDateString = (value) => {
  const match = DATE_PATTERN.exec(String(value ?? ''))
  if (!match) return false
  const [, year, month, day] = match.map(Number)
  const date = new Date(Date.UTC(year, month - 1, day))
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
}

// 日期字串加幾天（純日曆計算，用 UTC 避開夏令時間）。
export const addDaysToDateString = (dateString, days) => {
  if (!isValidDateString(dateString)) return ''
  const [year, month, day] = dateString.split('-').map(Number)
  const date = new Date(Date.UTC(year, month - 1, day + Number(days || 0)))
  return date.toISOString().slice(0, 10)
}

// 發券的預設到期日＝台灣今天 + 券種有效天數（後端 CouponExpiry 同規則）。
export const getDefaultExpiryDate = (validDays, now = new Date()) =>
  addDaysToDateString(getTaiwanDateString(now), validDays)

// 'yyyy-MM-dd' 是否早於台灣今天（發券到期日不能早於今天）。
export const isBeforeTaiwanToday = (dateString, now = new Date()) =>
  isValidDateString(dateString) && dateString < getTaiwanDateString(now)

// 時間點（例如 expiresAt）→ 台灣日期 '2027/02/07'；'yyyy-MM-dd' 字串（生日）直接換格式。
export const formatTaiwanDate = (value) => {
  if (isValidDateString(value)) return value.replaceAll('-', '/')
  const dateString = getTaiwanDateString(value)
  return dateString ? dateString.replaceAll('-', '/') : ''
}

export const formatCouponExpiry = (expiresAt) => {
  const date = formatTaiwanDate(expiresAt)
  return date ? `${date} 前` : ''
}

// 已發出的券的狀態（後端回應當下算好：usable / used / expired）。
export const COUPON_STATUS = Object.freeze({
  USABLE: 'usable',
  USED: 'used',
  EXPIRED: 'expired',
})

export const COUPON_STATUS_OPTIONS = Object.freeze([
  { value: COUPON_STATUS.USABLE, label: '可使用' },
  { value: COUPON_STATUS.USED, label: '已使用' },
  { value: COUPON_STATUS.EXPIRED, label: '已過期' },
])

export const getCouponStatusLabel = (status) =>
  COUPON_STATUS_OPTIONS.find((option) => option.value === status)?.label || ''

// 用掉這張券的訂單：有訂單編號用編號，否則 #id；訂單被刪掉時 usedOrderId 會變 NULL（usedAt 保留，券仍是已使用）。
export const formatCouponUsedOrder = ({ usedOrderNo, usedOrderId } = {}) => {
  if (usedOrderNo) return `訂單 ${usedOrderNo}`
  return usedOrderId ? `訂單 #${usedOrderId}` : '訂單已刪除'
}
