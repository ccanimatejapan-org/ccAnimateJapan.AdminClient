import { formatCouponExpiry, formatCouponTypeOptionLabel, getCouponStatusLabel } from '@/modules/coupon/utils/couponDisplay'

// 邀請好友（畫面 A8，1D）的設定表單、提示文字與紀錄顯示。
// 檢查規則與訊息鏡像 AdminAPI `Application/Invites/InviteRules.cs` 與 `UpdateInviteSettingsHandler`：
//   開啟時兩個券種都必填、都要存在且啟用中；關閉時可以留著停用中或空的券種（前端不擋，後端會擋「找不到這個券種」）。
// 後端是最後一道（存檔時鎖設定 → 券種 FOR SHARE 再檢查），改規則要兩邊一起改。

export const INVITE_KEYWORD_MAX_LENGTH = 100

const toPositiveId = (value) => {
  const id = Number(value)
  return Number.isInteger(id) && id > 0 ? id : null
}

export const createInviteSettingsForm = (settings) => ({
  isEnabled: Boolean(settings?.isEnabled),
  inviterCouponTypeId: toPositiveId(settings?.inviterCouponTypeId),
  inviteeCouponTypeId: toPositiveId(settings?.inviteeCouponTypeId),
})

const findCouponType = (couponTypes, id) => (couponTypes || []).find((type) => type.id === id) || null

export const getCouponTypeInactiveMessage = (name) =>
  name ? `券種「${name}」已停用，不能用在邀請好友` : '券種已停用，不能用在邀請好友'

// 回第一個錯誤訊息，沒有錯回 ''。順序和後端一樣：先邀請人、再被邀請人；都選了才看存不存在、有沒有停用。
export const validateInviteSettingsForm = (form, couponTypes) => {
  if (!form?.isEnabled) return ''
  const inviterId = toPositiveId(form.inviterCouponTypeId)
  const inviteeId = toPositiveId(form.inviteeCouponTypeId)
  if (!inviterId) return '開啟邀請功能時，請選擇邀請人拿到的券種'
  if (!inviteeId) return '開啟邀請功能時，請選擇被邀請人拿到的券種'

  for (const id of [inviterId, inviteeId]) {
    const type = findCouponType(couponTypes, id)
    if (!type) return '找不到這個券種'
    if (!type.isActive) return getCouponTypeInactiveMessage(type.name)
  }
  return ''
}

export const buildInviteSettingsPayload = (form) => ({
  isEnabled: Boolean(form.isEnabled),
  inviterCouponTypeId: toPositiveId(form.inviterCouponTypeId),
  inviteeCouponTypeId: toPositiveId(form.inviteeCouponTypeId),
})

// 表單和目前存著的設定不一樣才需要存（「儲存設定」按鈕用）。
export const isInviteSettingsDirty = (form, settings) => {
  const saved = createInviteSettingsForm(settings)
  const current = buildInviteSettingsPayload(form)
  return (
    current.isEnabled !== saved.isEnabled ||
    current.inviterCouponTypeId !== saved.inviterCouponTypeId ||
    current.inviteeCouponTypeId !== saved.inviteeCouponTypeId
  )
}

// 下拉選單：只列啟用中的券種；目前選著的券種已停用時也放進來（標「已停用」），不然選單會變成空白看不出選了什麼。
export const buildInviteCouponTypeOptions = (couponTypes, selectedId) => {
  const id = toPositiveId(selectedId)
  return (couponTypes || [])
    .filter((type) => type.isActive || type.id === id)
    .map((type) => ({
      value: type.id,
      label: type.isActive ? formatCouponTypeOptionLabel(type) : `${formatCouponTypeOptionLabel(type)}（已停用）`,
      isActive: Boolean(type.isActive),
    }))
}

// 開著但沒生效（有券種被停用）時的提示；其他情況回 ''。
export const getInviteInactiveWarning = (settings) => {
  if (!settings?.isEnabled || settings.isEffective) return ''
  const inactiveNames = [settings.inviterCouponType, settings.inviteeCouponType]
    .filter((type) => type && !type.isActive)
    .map((type) => `「${type.name}」`)
  const reason = inactiveNames.length
    ? `券種${[...new Set(inactiveNames)].join('、')}已停用`
    : '還沒選好券種'
  return `邀請功能是開啟的，但${reason}，所以前台目前不會出現邀請碼欄位，也不會發券。請改選啟用中的券種後再儲存。`
}

export const buildInviteSavedMessage = (settings) => {
  if (!settings?.isEnabled) return '已儲存：邀請功能關閉，前台不會出現邀請碼欄位。已發的券不受影響。'
  const inviter = settings.inviterCouponType?.name || ''
  const invitee = settings.inviteeCouponType?.name || ''
  return `已儲存：邀請功能開啟。邀請人拿「${inviter}」，被邀請人拿「${invitee}」；只影響之後的邀請。`
}

// 「最後儲存：2026/12/10 王大明」。沒存過（沒有 updatedAt）回 ''。
export const formatInviteSettingsUpdated = (settings, formatDate) => {
  if (!settings?.updatedAt) return ''
  const date = formatDate(settings.updatedAt)
  return settings.updatedAdminName ? `最後儲存：${date} ${settings.updatedAdminName}` : `最後儲存：${date}`
}

// 會員名字：有填姓名用姓名，LINE 名稱不同時放括號；都沒有時「未填名字」。
export const formatInviteMemberName = (name, displayName) => {
  const realName = String(name || '').trim()
  const lineName = String(displayName || '').trim()
  if (realName && lineName && realName !== lineName) return `${realName}（${lineName}）`
  return realName || lineName || '未填名字'
}

// 邀請紀錄裡的一張券：「新朋友 100 元券」「2027/02/07 前」＋狀態。
export const formatInviteCoupon = (coupon) => ({
  name: coupon?.couponTypeName || '',
  expiry: formatCouponExpiry(coupon?.expiresAt),
  status: coupon?.status || '',
  statusLabel: getCouponStatusLabel(coupon?.status),
})

// 網址上的 ?inviter=（顧客詳情「查看」帶過來的邀請人會員 id）：正整數才算，其他當沒有。
export const parseInviterFilter = (value) => {
  const raw = Array.isArray(value) ? value[0] : value
  if (typeof raw !== 'string' && typeof raw !== 'number') return null
  if (!/^\d+$/.test(String(raw))) return null
  return toPositiveId(raw)
}

export const normalizeInviteKeyword = (value) => String(value ?? '').trim().slice(0, INVITE_KEYWORD_MAX_LENGTH)
