<script setup>
import { formatDateTime } from '@/shared/utils/format'
import { COUPON_NOTIFICATION_STATUS, getCouponNotificationStatusLabel } from '@/shared/constants/couponTypes'
import {
  COUPON_STATUS,
  formatCouponCondition,
  formatCouponDiscount,
  formatCouponUsedOrder,
  formatTaiwanDate,
  getCouponStatusLabel,
} from '@/modules/coupon/utils/couponDisplay'

// 已發出的券：每張券一列。狀態由後端算（usable / used / expired）；到期日顯示台灣日期。
// LINE 通知欄只有手動發券且勾了通知才有值（1 待發送 / 2 已發送 / 3 發送失敗 / 4 不發送），失敗原因放滑過提示。
defineProps({
  items: {
    type: Array,
    required: true,
  },
  isLoading: {
    type: Boolean,
    default: false,
  },
  emptyText: {
    type: String,
    default: '目前沒有已發出的券。',
  },
})

const getMemberLabel = (item) => item.memberName || item.memberDisplayName || `會員 #${item.memberId}`

const getLineTone = (status) => {
  if (status === COUPON_NOTIFICATION_STATUS.SENT) return 'ok'
  if (status === COUPON_NOTIFICATION_STATUS.FAILED) return 'error'
  if (status === COUPON_NOTIFICATION_STATUS.SKIPPED) return 'muted'
  return 'pending'
}
</script>

<template>
  <p v-if="!items.length" class="coupon-empty">{{ isLoading ? '正在讀取已發出的券...' : emptyText }}</p>
  <div v-else class="coupon-table-wrap">
    <table class="coupon-table coupon-table--issued">
      <thead>
        <tr>
          <th scope="col">券</th>
          <th scope="col">會員</th>
          <th scope="col">券種</th>
          <th scope="col">狀態</th>
          <th scope="col">到期日</th>
          <th scope="col">發放原因</th>
          <th scope="col">LINE 通知</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="item in items" :key="item.id">
          <td class="coupon-table__id">#{{ item.id }}</td>
          <td>
            <span class="coupon-table__strong">{{ getMemberLabel(item) }}</span>
            <small>#{{ item.memberId }}<template v-if="item.memberName && item.memberDisplayName">．{{ item.memberDisplayName }}</template></small>
          </td>
          <td>
            <span class="coupon-table__strong">{{ item.couponTypeName }}</span>
            <small>{{ formatCouponDiscount(item) }}．{{ formatCouponCondition(item.minAmount) }}</small>
          </td>
          <td>
            <span class="coupon-status" :class="`coupon-status--${item.status}`">{{ getCouponStatusLabel(item.status) || '—' }}</span>
            <small v-if="item.status === COUPON_STATUS.USED">{{ formatCouponUsedOrder(item) }}</small>
          </td>
          <td class="coupon-table__date">{{ formatTaiwanDate(item.expiresAt) || '—' }}</td>
          <td class="coupon-table__reason">
            <span>{{ item.reason }}</span>
            <small>{{ item.issuedAdminName || '系統' }}．{{ formatDateTime(item.issuedAt) }}</small>
          </td>
          <td>
            <span
              v-if="item.lineNotifyStatus"
              class="coupon-line"
              :class="`coupon-line--${getLineTone(item.lineNotifyStatus)}`"
              :title="item.lineNotifyError || undefined"
            >
              {{ getCouponNotificationStatusLabel(item.lineNotifyStatus) }}
            </span>
            <span v-else class="coupon-line coupon-line--none">—</span>
            <small v-if="item.lineNotifyError" class="coupon-table__error">{{ item.lineNotifyError }}</small>
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>

<style scoped lang="scss" src="../styles/coupon-tables.scss"></style>
