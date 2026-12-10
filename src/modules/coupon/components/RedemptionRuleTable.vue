<script setup>
import ToggleSwitch from '@/shared/components/ToggleSwitch.vue'
import { formatNumber } from '@/shared/utils/format'
import { formatCouponCondition, formatCouponDiscount } from '@/modules/coupon/utils/couponDisplay'

// 點數兌換規則列表（畫面 A6）：需要點數 / 換成券種 / 券的內容 / 已兌換 / 上架開關。
// 規則建立後不能改（要改請下架後新增）；券種停用時規則已被後端一起下架，開關鎖住（要先到「券種」重新啟用）。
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

defineEmits(['toggle'])

const ACCENT = '#a8456f'

const getToggleTitle = (item) => {
  if (!item.couponTypeIsActive) return '券種已停用，不能上架'
  return item.isActive ? '上架中，點一下下架（已換出的券照常能用）' : '未上架，點一下上架'
}
</script>

<template>
  <p v-if="!items.length" class="coupon-empty">
    {{ isLoading ? '正在讀取兌換規則...' : '目前沒有兌換規則，按右上角 ＋ 新增。' }}
  </p>
  <div v-else class="coupon-table-wrap">
    <table class="coupon-table">
      <thead>
        <tr>
          <th scope="col" class="is-number">需要點數</th>
          <th scope="col">換成券種</th>
          <th scope="col">券的內容</th>
          <th scope="col" class="is-number">已兌換</th>
          <th scope="col">上架</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="item in items" :key="item.id" :class="{ 'is-inactive': !item.isActive }">
          <td class="is-number coupon-table__strong">{{ formatNumber(item.points) }} 點</td>
          <td class="coupon-table__name">
            {{ item.couponTypeName }}
            <span v-if="!item.couponTypeIsActive" class="coupon-badge coupon-badge--muted">券種已停用</span>
          </td>
          <td>
            <span class="coupon-table__discount">{{ formatCouponDiscount(item) }}</span>
            <small>{{ formatCouponCondition(item.minAmount) }}．兌換後 {{ item.validDays }} 天</small>
          </td>
          <td class="is-number">{{ formatNumber(item.redeemedCount) }}</td>
          <td>
            <span class="redemption-toggle">
              <ToggleSwitch
                :checked="item.isActive"
                :label="`${item.isActive ? '下架' : '上架'}兌換規則：${item.points} 點換${item.couponTypeName}`"
                :title="getToggleTitle(item)"
                :busy="mutatingId === item.id"
                :locked="!item.couponTypeIsActive"
                :accent="ACCENT"
                @toggle="$emit('toggle', item)"
              />
              <small v-if="!item.couponTypeIsActive">券種已停用，不能上架</small>
            </span>
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>

<style scoped lang="scss" src="../styles/coupon-tables.scss"></style>
<style scoped lang="scss">
.redemption-toggle {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}

.coupon-table td .redemption-toggle small {
  margin-top: 0;
  white-space: nowrap;
}
</style>
