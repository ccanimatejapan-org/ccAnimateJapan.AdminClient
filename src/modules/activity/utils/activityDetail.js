import { formatCurrency, formatNumber } from '@/shared/utils/format'
import { GroupBuyStatus, ShippingMode } from '@/modules/activity/utils/activityMapper'

// 活動詳細資料抽屜的「運費 / 開團」明細：依運費模式列出該模式實際會用到的設定值
// （與活動表單顯示的欄位一致，見 ARCHITECTURE.md「功能備註：運費模式」）。現貨活動不顯示運費設定，回傳空陣列。
export const getActivityShippingDetails = (activity) => {
  if (!activity?.isPreOrder) return []

  const rows = [{ label: '運費模式', value: activity.shippingModeText || '-' }]

  if (activity.shippingMode === ShippingMode.PerItemPrepaid) {
    rows.push(
      { label: '每件預收運費', value: formatCurrency(activity.perItemShipping) },
      { label: '運費成本', value: formatCurrency(activity.shippingCost) },
      { label: '成團數量', value: `${formatNumber(activity.groupBuyThreshold)} 件` },
    )
  } else if (activity.shippingMode === ShippingMode.FreeOverAmount) {
    rows.push(
      { label: '免運門檻', value: formatCurrency(activity.freeShippingThreshold) },
      { label: '運費成本', value: formatCurrency(activity.shippingCost) },
    )
  } else {
    rows.push({ label: '開團數量', value: `${formatNumber(activity.groupBuyThreshold)} 件` })
  }

  // 表單也只在「有運費的模式 + 流團」才出現這個開關
  const canTopUp =
    activity.shippingMode === ShippingMode.PerItemPrepaid ||
    activity.shippingMode === ShippingMode.FreeOverAmount
  if (canTopUp && activity.groupBuyStatus === GroupBuyStatus.Failed) {
    rows.push({ label: '允許顧客補運費', value: activity.allowCustomerShippingTopUp ? '是' : '否' })
  }

  return rows
}
