import { ActivityEnum } from '@/modules/activity/utils/activityMapper'

// 活動列表與活動詳細資料抽屜共用的徽章顏色（樣式在 styles/activity-badges.scss）
export const getActivityStatusBadgeClass = (status) => {
  const normalizedStatus = Number(status)

  if (normalizedStatus === ActivityEnum.Started) return 'status-badge--active'
  if (normalizedStatus === ActivityEnum.Ended) return 'status-badge--ended'

  return 'status-badge--not-started'
}

export const getPreOrderBadgeClass = (activity) =>
  activity?.isPreOrder ? 'preorder-badge--preorder' : 'preorder-badge--open'

export const getGroupBuyBadgeClass = (status) => {
  if (status === 'Recruiting') return 'groupbuy-badge--recruiting'
  if (status === 'Formed') return 'groupbuy-badge--formed'
  if (status === 'Failed') return 'groupbuy-badge--failed'
  return 'groupbuy-badge--none'
}
