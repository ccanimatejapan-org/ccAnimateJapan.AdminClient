<script setup>
import IconActionButton from '@/shared/components/IconActionButton.vue'
import ToggleSwitch from '@/shared/components/ToggleSwitch.vue'
import { formatNumber } from '@/shared/utils/format'
import { formatCouponCondition, formatCouponDiscount } from '@/modules/coupon/utils/couponDisplay'

// 券種列表（畫面 A1）：名稱 / 內容 / 已發／已用 / 啟用開關 / 改名、發券。
// 券種發出後優惠內容不能改，只能改名或停用；停用的券種不能發券（後端也擋）。
defineProps({
  items: {
    type: Array,
    required: true,
  },
  isLoading: {
    type: Boolean,
    default: false,
  },
  mutatingId: {
    type: Number,
    default: null,
  },
})

defineEmits(['toggle', 'rename', 'issue'])

const ACCENT = '#a8456f'
</script>

<template>
  <p v-if="!items.length" class="coupon-empty">
    {{ isLoading ? '正在讀取券種...' : '目前沒有券種，按右上角 ＋ 新增。' }}
  </p>
  <div v-else class="coupon-table-wrap">
    <table class="coupon-table">
      <thead>
        <tr>
          <th scope="col">名稱</th>
          <th scope="col">內容</th>
          <th scope="col" class="is-number">已發／已用</th>
          <th scope="col">啟用</th>
          <th scope="col" class="is-actions">操作</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="item in items" :key="item.id" :class="{ 'is-inactive': !item.isActive }">
          <td class="coupon-table__name">
            {{ item.name }}
            <span v-if="!item.isActive" class="coupon-badge coupon-badge--muted">已停用</span>
          </td>
          <td>
            <span class="coupon-table__discount">{{ formatCouponDiscount(item) }}</span>
            <small>{{ formatCouponCondition(item.minAmount) }}．{{ item.validDays }} 天</small>
          </td>
          <td class="is-number">{{ formatNumber(item.issuedCount) }}／{{ formatNumber(item.usedCount) }}</td>
          <td>
            <ToggleSwitch
              :checked="item.isActive"
              :label="`${item.isActive ? '停用' : '啟用'}券種：${item.name}`"
              :title="item.isActive ? '啟用中，點一下停用（已發出的券照常能用）' : '已停用，點一下重新啟用'"
              :busy="mutatingId === item.id"
              :accent="ACCENT"
              @toggle="$emit('toggle', item)"
            />
          </td>
          <td class="is-actions">
            <span class="coupon-table__actions">
              <IconActionButton
                icon="edit"
                :accent="ACCENT"
                :label="`改名：${item.name}`"
                @click="$emit('rename', item)"
              />
              <IconActionButton
                icon="ticket"
                :accent="ACCENT"
                :label="item.isActive ? `發券：${item.name}` : '已停用，請先啟用再發券'"
                :disabled="!item.isActive"
                @click="$emit('issue', item)"
              />
            </span>
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>

<style scoped lang="scss" src="../styles/coupon-tables.scss"></style>
