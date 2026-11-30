<script setup>
import { computed } from 'vue'
import { ROUTE_NAMES } from '@/shared/constants/routes'

// 活動的子頁籤：活動資訊 / 商品 / 訂單 / 庫存。目前只有「商品」是這一頁，
// 其他三個連到既有頁面並帶 activityId（各頁自己處理：活動列表打開詳細資料、訂單頁選取活動、庫存頁只顯示該活動）。
const props = defineProps({
  activityId: {
    type: Number,
    required: true,
  },
  productCount: {
    type: Number,
    default: null,
  },
})

const sections = computed(() => {
  const query = { activityId: props.activityId }
  return [
    { key: 'info', label: '活動資訊', to: { name: ROUTE_NAMES.ACTIVITY, query }, tone: 'activity' },
    {
      key: 'products',
      label: '商品',
      count: props.productCount,
      to: { name: ROUTE_NAMES.ACTIVITY_PRODUCTS, params: { activityId: props.activityId } },
      tone: 'product',
      isCurrent: true,
    },
    { key: 'orders', label: '訂單', to: { name: ROUTE_NAMES.ORDERS, query }, tone: 'order' },
    { key: 'inventory', label: '庫存', to: { name: ROUTE_NAMES.INVENTORY, query }, tone: 'inventory' },
  ]
})
</script>

<template>
  <nav class="activity-section-tabs" aria-label="活動功能">
    <RouterLink
      v-for="section in sections"
      :key="section.key"
      :to="section.to"
      class="activity-section-tab"
      :class="[`activity-section-tab--${section.tone}`, { 'is-current': section.isCurrent }]"
      :aria-current="section.isCurrent ? 'page' : undefined"
    >
      <span>{{ section.label }}</span>
      <span v-if="section.count !== null && section.count !== undefined" class="activity-section-tab__count">
        {{ section.count }}
      </span>
    </RouterLink>
  </nav>
</template>

<style scoped>
.activity-section-tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  border-bottom: 1px solid #e4ddd6;
}

.activity-section-tab {
  --tab-accent: #277867;
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-height: 40px;
  border-radius: 10px 10px 0 0;
  color: #6b5d52;
  font-size: 0.92rem;
  font-weight: 850;
  padding: 0 14px;
  text-decoration: none;
}

.activity-section-tab--activity {
  --tab-accent: #b84d55;
}

.activity-section-tab--order {
  --tab-accent: #c48445;
}

.activity-section-tab:hover {
  background: color-mix(in srgb, var(--tab-accent) 8%, transparent);
  color: var(--tab-accent);
}

.activity-section-tab:focus-visible {
  outline: 2px solid var(--tab-accent);
  outline-offset: -2px;
}

.activity-section-tab.is-current {
  color: var(--tab-accent);
}

.activity-section-tab.is-current::after {
  position: absolute;
  right: 10px;
  bottom: -1px;
  left: 10px;
  height: 3px;
  border-radius: 3px 3px 0 0;
  background: var(--tab-accent);
  content: '';
}

.activity-section-tab__count {
  min-width: 22px;
  border-radius: 999px;
  background: color-mix(in srgb, var(--tab-accent) 14%, transparent);
  color: var(--tab-accent);
  font-size: 0.76rem;
  line-height: 20px;
  padding: 0 7px;
  text-align: center;
}
</style>
