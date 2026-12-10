import { httpClient } from '@/shared/api/httpClient'
import { toQueryString } from '@/shared/utils/queryString'

// 券種與已發出的券（AdminAPI CouponTypesController / MemberCouponsController，欄位見後端 docs/API.md）。
// httpClient 已帶 token、解開 envelope；列表回 `data`，異動回整個 envelope（呼叫端讀 `response?.data`）。

// 券種列表（含已停用、含已發／已用張數），啟用中的排前面。
export const listCouponTypes = async () => {
  const response = await httpClient.get('/api/coupon-types')
  return response?.data || []
}

// { name, discountType, value, maxDiscount, minAmount, validDays }，建立後優惠內容不能改。
export const createCouponType = (payload) => httpClient.post('/api/coupon-types', payload)

export const renameCouponType = (id, name) => httpClient.post(`/api/coupon-types/${id}/update`, { name })

export const setCouponTypeActive = (id, isActive) =>
  httpClient.post(`/api/coupon-types/${id}/${isActive ? 'activate' : 'deactivate'}`)

const emptyCouponPage = (page, pageSize) => ({ page, pageSize, totalCount: 0, totalPages: 0, items: [] })

// 已發出的券：status＝usable / used / expired（空白＝全部）。
export const listMemberCoupons = async ({ page = 1, pageSize = 30, memberId, couponTypeId, status } = {}) => {
  const query = toQueryString({ page, pageSize, memberId, couponTypeId, status })
  const response = await httpClient.get(`/api/member-coupons${query}`)
  return response?.data || emptyCouponPage(page, pageSize)
}

// { memberIds, couponTypeId, expiresOn, reason, notifyLine, lineMessage } → { issuedCount, lineQueuedCount, lineConfigured }
export const issueMemberCoupons = (payload) => httpClient.post('/api/member-coupons', payload)

// 點數兌換規則（AdminAPI PointRedemptionRulesController，1C）：上架中且券種啟用的排前面，再依點數由小到大。
export const listPointRedemptionRules = async () => {
  const response = await httpClient.get('/api/point-redemption-rules')
  return response?.data || []
}

// { points (1–999), couponTypeId（啟用中）, isActive }，建立後不能改。同券種已有上架規則時直接上架回 409。
export const createPointRedemptionRule = (payload) => httpClient.post('/api/point-redemption-rules', payload)

// 上架：券種停用回 400、同券種已有其他上架規則回 409；下架隨時可以（已換出的券不受影響）。
export const setPointRedemptionRuleActive = (id, isActive) =>
  httpClient.post(`/api/point-redemption-rules/${id}/${isActive ? 'activate' : 'deactivate'}`)

// 挑會員：{ keyword, joinedFrom, joinedTo, birthMonth, minOrders, maxOrders } → { totalCount, limit, tooMany, items }
export const searchCouponRecipients = async (filters = {}) => {
  const response = await httpClient.get(`/api/member-coupons/recipients${toQueryString(filters)}`)
  return response?.data || { totalCount: 0, limit: 0, tooMany: false, items: [] }
}

// 邀請好友設定（AdminAPI InviteSettingsController，1D）：只有一組。
// { isEnabled, isEffective, inviterCouponTypeId, inviteeCouponTypeId, inviterCouponType, inviteeCouponType, updatedAt, updatedAdminName }
export const getInviteSettings = async () => {
  const response = await httpClient.get('/api/invite-settings')
  return response?.data || null
}

// { isEnabled, inviterCouponTypeId, inviteeCouponTypeId }：開啟時兩個券種都必填且要啟用中（否則 400）。回整個 envelope。
export const updateInviteSettings = (payload) => httpClient.post('/api/invite-settings/update', payload)

// 邀請紀錄（AdminAPI MemberInvitesController，唯讀）：新的在前；keyword 比對邀請人，inviterMemberId 只看某位邀請人。
export const listMemberInvites = async ({ page = 1, pageSize = 30, inviterMemberId, keyword } = {}) => {
  const query = toQueryString({ page, pageSize, inviterMemberId, keyword })
  const response = await httpClient.get(`/api/member-invites${query}`)
  return response?.data || emptyCouponPage(page, pageSize)
}
