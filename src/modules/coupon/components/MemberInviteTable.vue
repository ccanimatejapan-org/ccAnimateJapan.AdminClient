<script setup>
import { formatDateTime } from '@/shared/utils/format'
import { formatInviteCoupon, formatInviteMemberName } from '@/modules/coupon/utils/inviteSettings'

// 邀請紀錄（畫面 A8 下半）：一位被邀請人一列（memberInvites.inviteeMemberId 唯一），新的在前。
// 兩張券的狀態由後端算（usable / used / expired）；到期日顯示台灣日期。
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
    default: '還沒有人用邀請碼。',
  },
})

const memberName = (name, displayName) => formatInviteMemberName(name, displayName)
</script>

<template>
  <p v-if="!items.length" class="coupon-empty">{{ isLoading ? '正在讀取邀請紀錄...' : emptyText }}</p>
  <div v-else class="coupon-table-wrap">
    <table class="coupon-table coupon-table--invites">
      <thead>
        <tr>
          <th scope="col">時間</th>
          <th scope="col">邀請人</th>
          <th scope="col">被邀請人</th>
          <th scope="col">被邀請人的券</th>
          <th scope="col">邀請人的券</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="item in items" :key="item.id">
          <td class="coupon-table__date">{{ formatDateTime(item.createdAt) }}</td>
          <td>
            <span class="coupon-table__strong">{{ memberName(item.inviterName, item.inviterDisplayName) }}</span>
            <small>#{{ item.inviterMemberId }}</small>
          </td>
          <td>
            <span class="coupon-table__strong">{{ memberName(item.inviteeName, item.inviteeDisplayName) }}</span>
            <small>#{{ item.inviteeMemberId }}</small>
          </td>
          <!-- 欄位順序：被邀請人的券、邀請人的券 -->
          <td v-for="(coupon, index) in [formatInviteCoupon(item.inviteeCoupon), formatInviteCoupon(item.inviterCoupon)]" :key="index">
            <span class="coupon-table__strong">{{ coupon.name || '—' }}</span>
            <small class="coupon-table__coupon-meta">
              <span v-if="coupon.statusLabel" class="coupon-status" :class="`coupon-status--${coupon.status}`">{{ coupon.statusLabel }}</span>
              <span v-if="coupon.expiry">{{ coupon.expiry }}</span>
            </small>
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>

<style scoped lang="scss" src="../styles/coupon-tables.scss"></style>
<style scoped lang="scss">
.coupon-table__coupon-meta {
  display: flex !important;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  margin-top: 4px !important;
}
</style>
