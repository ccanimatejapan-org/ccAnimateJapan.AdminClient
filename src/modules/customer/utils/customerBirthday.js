import { getTaiwanDateString, isValidDateString } from '@/modules/coupon/utils/couponDisplay'

// 顧客生日（後台修改）。規則鏡像後端 SetCustomerBirthdayHandler：空白＝清空；不能是未來（台灣日期）、不能早於 1900-01-01。
// 台灣日期工具放在 coupon 模組（顧客 → 優惠券的領域相依，見 ARCHITECTURE.md「跨模組相依」）。
export const BIRTHDAY_MIN_DATE = '1900-01-01'

export const validateCustomerBirthday = (value, now = new Date()) => {
  const birthday = String(value ?? '').trim()
  if (!birthday) return ''
  if (!isValidDateString(birthday)) return '生日格式要是 yyyy-MM-dd'
  if (birthday > getTaiwanDateString(now)) return '生日不能是未來的日期'
  if (birthday < BIRTHDAY_MIN_DATE) return '生日不能早於 1900-01-01'
  return ''
}
