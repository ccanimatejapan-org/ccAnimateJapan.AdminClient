<script setup>
import { computed } from 'vue'
import { getOrderStatusLabel, getOrderStatusTone } from '@/modules/order/utils/orderStatuses'

// 訂單狀態標籤：文字 + 顏色分組（分組規則見 orderStatuses.js 的 getOrderStatusTone）
const props = defineProps({
  status: {
    type: [Number, String],
    default: null,
  },
})

const label = computed(() => getOrderStatusLabel(props.status))
const tone = computed(() => getOrderStatusTone(props.status))
</script>

<template>
  <span class="order-status-chip" :class="`order-status-chip--${tone}`">
    <span class="order-status-chip__dot" aria-hidden="true" />
    {{ label }}
  </span>
</template>

<style scoped lang="scss">
@use '../styles/order-status-tones' as tones;

.order-status-chip {
  --chip-bg: #f1f3f2;
  --chip-border: #d9dfdc;
  --chip-text: #5d6a64;
  display: inline-flex;
  min-height: 26px;
  align-items: center;
  /* 放在 grid 格子裡（例如顧客詳情的訂單列）時不要被拉滿整格 */
  justify-self: start;
  gap: 6px;
  border: 1px solid var(--chip-border);
  border-radius: 999px;
  background: var(--chip-bg);
  color: var(--chip-text);
  font-size: 0.84rem;
  font-weight: 800;
  line-height: 1.2;
  padding: 2px 10px;
  white-space: nowrap;
}

.order-status-chip__dot {
  width: 7px;
  height: 7px;
  flex: 0 0 auto;
  border-radius: 999px;
  background: currentColor;
}

/* 顏色分組（要我處理 / 等顧客 / 已付款 / 商品流程中 / 已結束）定義在 _order-status-tones.scss */
@include tones.order-status-tones('.order-status-chip');

.order-status-chip--canceled {
  text-decoration: line-through;
}
</style>
