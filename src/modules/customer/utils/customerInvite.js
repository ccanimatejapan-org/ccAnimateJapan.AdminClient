import { formatInviteMemberName } from '@/modules/coupon/utils/inviteSettings'

// 顧客詳情的「邀請好友」段（1D，AdminAPI CustomerDetailResponse 的 inviteCode / invitedBy / inviteCount）。

// 邀請碼分大小寫、10 碼，原樣顯示；會員第一次打開前台「邀請好友」頁才會產生，之前是 null。
export const formatCustomerInviteCode = (inviteCode) => inviteCode || '還沒有（顧客還沒打開過邀請好友頁）'

// 「王小明（Ming） #10．2026/12/10 填碼」；沒有邀請人回 ''。
export const formatCustomerInviter = (invitedBy, formatDate) => {
  if (!invitedBy?.memberId) return ''
  const name = `${formatInviteMemberName(invitedBy.name, invitedBy.displayName)} #${invitedBy.memberId}`
  const date = invitedBy.createdAt ? formatDate(invitedBy.createdAt) : ''
  return date ? `${name}．${date} 填碼` : name
}

export const formatCustomerInviteCount = (inviteCount) => {
  const count = Number(inviteCount) || 0
  return count > 0 ? `邀請了 ${count} 位` : '還沒有邀請到朋友'
}
