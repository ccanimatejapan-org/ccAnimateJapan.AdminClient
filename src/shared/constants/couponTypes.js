// 優惠券相關狀態碼的鏡像（權威在 AdminAPI，見 docs/STATUS_CODES.md 第 12、14 組）。改值要四個 repo 一起改。

// couponTypes.discountType — AdminAPI Application/Coupons/CouponDiscountTypeCodes.cs
export const DISCOUNT_TYPE = Object.freeze({
  FIXED_AMOUNT: 1,
  PERCENT: 2,
})

export const DISCOUNT_TYPE_OPTIONS = Object.freeze([
  { value: DISCOUNT_TYPE.FIXED_AMOUNT, label: '固定金額' },
  { value: DISCOUNT_TYPE.PERCENT, label: '百分比' },
])

// memberCouponNotifications.status — AdminAPI Application/Coupons/CouponNotificationStatusCodes.cs（只有後台用）
export const COUPON_NOTIFICATION_STATUS = Object.freeze({
  PENDING: 1,
  SENT: 2,
  FAILED: 3,
  SKIPPED: 4,
})

export const COUPON_NOTIFICATION_STATUS_OPTIONS = Object.freeze([
  { value: COUPON_NOTIFICATION_STATUS.PENDING, label: '待發送' },
  { value: COUPON_NOTIFICATION_STATUS.SENT, label: '已發送' },
  { value: COUPON_NOTIFICATION_STATUS.FAILED, label: '發送失敗' },
  { value: COUPON_NOTIFICATION_STATUS.SKIPPED, label: '不發送' },
])

const labelOf = (options, value) => options.find((option) => option.value === Number(value))?.label || ''

export const getDiscountTypeLabel = (value) => labelOf(DISCOUNT_TYPE_OPTIONS, value)
export const getCouponNotificationStatusLabel = (value) => labelOf(COUPON_NOTIFICATION_STATUS_OPTIONS, value)
