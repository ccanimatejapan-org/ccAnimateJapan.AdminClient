import { formatCouponSummary } from '@/modules/coupon/utils/couponDisplay'
import { parseOptionalInteger } from '@/modules/coupon/utils/couponForm'

// 點數兌換規則（畫面 A6、A6-1）的前端檢查、payload、預覽與提示文字。
// 規則與訊息鏡像 AdminAPI `Application/Points/PointRules.cs`（ValidateRedemptionRule、ActiveRuleExistsMessage），
// 後端是最後一道（同券種只能一條上架靠部分唯一索引，撞到回 409），改規則要兩邊一起改。

export const REDEMPTION_POINT_LIMITS = Object.freeze({
  MIN: 1,
  MAX: 999,
})

export const createEmptyRedemptionRuleForm = () => ({
  points: '',
  couponTypeId: null,
  isActive: true,
})

const isValidPoints = (points) =>
  Number.isInteger(points) && points >= REDEMPTION_POINT_LIMITS.MIN && points <= REDEMPTION_POINT_LIMITS.MAX

// 回第一個錯誤訊息，沒有錯回 ''。順序和後端一樣：先點數、再券種。
export const validateRedemptionRuleForm = (form) => {
  if (!isValidPoints(parseOptionalInteger(form.points))) {
    return `需要點數要在 ${REDEMPTION_POINT_LIMITS.MIN}–${REDEMPTION_POINT_LIMITS.MAX} 之間`
  }
  if (!(Number(form.couponTypeId) > 0)) return '請選擇券種'
  return ''
}

export const buildRedemptionRulePayload = (form) => ({
  points: parseOptionalInteger(form.points),
  couponTypeId: Number(form.couponTypeId),
  isActive: Boolean(form.isActive),
})

// 顧客在集點卡看到的那一行：「8 點 換「集點 150 元券」（滿 NT$800 折 NT$150，兌換後 30 天內有效）」。
// 點數不合法或沒選券種時回 ''（不顯示預覽）。
export const formatRedemptionPreview = (points, couponType) => {
  const value = parseOptionalInteger(points)
  if (!isValidPoints(value) || !couponType) return ''
  return `${value} 點 換「${couponType.name}」（${formatCouponSummary(couponType)}，兌換後 ${couponType.validDays} 天內有效）`
}

// 這個券種目前上架中的規則（券種停用時規則會跟著下架，所以只看規則的 isActive）。
export const findActiveRuleForCouponType = (rules, couponTypeId) =>
  (rules || []).find((rule) => rule.isActive && rule.couponTypeId === couponTypeId) || null

// 選到的券種已經有上架規則時的提示。要直接上架會被後端擋（409），先不上架則可以建立。
export const getActiveRuleWarning = (activeRule, isActive) => {
  if (!activeRule) return ''
  const existing = `「${activeRule.couponTypeName}」已有上架中的兌換規則（${activeRule.points} 點）`
  return isActive
    ? `${existing}，同一個券種只能有一條上架；要直接上架請先把舊的下架，或改選「先不上架」。`
    : `${existing}；這條會先建立但不上架，之後要上架得先把舊的下架。`
}

// 列表開關切換後的提示。
export const buildRuleToggleMessage = (rule, isActive) =>
  isActive
    ? `已上架：${rule.points} 點換「${rule.couponTypeName}」。`
    : `已下架：${rule.points} 點換「${rule.couponTypeName}」，顧客不能再換，已換出的券照常能用。`

export const buildRuleCreatedMessage = (rule) =>
  `已新增兌換規則：${rule.points} 點換「${rule.couponTypeName}」（${rule.isActive ? '已上架' : '先不上架'}）。`
