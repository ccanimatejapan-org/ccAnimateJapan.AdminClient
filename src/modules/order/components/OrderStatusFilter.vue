<script setup>
import { computed } from 'vue'
import { buildOrderStatusFilterOptions } from '@/modules/order/utils/orderStatuses'

// 訂單狀態快速篩選：點膠囊就篩選，膠囊上有筆數，顏色和表格的狀態標籤一致。
// orders：只套了搜尋關鍵字的訂單（筆數不受目前選的狀態影響）。
// v-model 是 ''（全部）、狀態碼，或 ORDER_RECONCILE_FILTER（「待對帳」：狀態 2 且付款狀態 2）。
const props = defineProps({
  orders: {
    type: Array,
    required: true,
  },
  modelValue: {
    type: [String, Number],
    default: '',
  },
})

const emit = defineEmits(['update:modelValue'])

const options = computed(() => buildOrderStatusFilterOptions(props.orders, props.modelValue))

const isSelected = (option) => String(option.value) === String(props.modelValue ?? '')

const select = (option) => {
  // 再點一次已選的狀態 = 回到全部
  emit('update:modelValue', isSelected(option) && option.value !== '' ? '' : option.value)
}
</script>

<template>
  <div class="order-status-filter" role="group" aria-label="依訂單狀態篩選">
    <button
      v-for="option in options"
      :key="option.value === '' ? 'all' : option.value"
      type="button"
      class="order-status-filter__chip"
      :class="[
        `order-status-filter__chip--${option.tone}`,
        { 'is-selected': isSelected(option), 'is-all': option.value === '' },
      ]"
      :aria-pressed="isSelected(option)"
      @click="select(option)"
    >
      <span>{{ option.label }}</span>
      <span class="order-status-filter__count">{{ option.count }}</span>
    </button>
  </div>
</template>

<style scoped lang="scss">
@use '../styles/order-status-tones' as tones;

.order-status-filter {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.order-status-filter__chip {
  --chip-bg: #fffdf9;
  --chip-border: #e8d8c8;
  --chip-text: #6b543a;
  display: inline-flex;
  min-height: 34px;
  align-items: center;
  gap: 6px;
  border: 1px solid var(--chip-border);
  border-radius: 999px;
  background: #ffffff;
  color: var(--chip-text);
  cursor: pointer;
  font: inherit;
  font-size: 0.84rem;
  font-weight: 800;
  padding: 0 6px 0 12px;
  white-space: nowrap;
}

.order-status-filter__chip:hover {
  background: var(--chip-bg);
}

.order-status-filter__chip:focus-visible {
  outline: 2px solid #c48445;
  outline-offset: 2px;
}

/* 選取中：底色換成該狀態的顏色並加粗外框 */
.order-status-filter__chip.is-selected {
  border-color: var(--chip-text);
  background: var(--chip-bg);
  box-shadow: inset 0 0 0 1px var(--chip-text);
}

.order-status-filter__chip.is-all.is-selected {
  --chip-bg: #fff4e6;
  --chip-text: #8a5b24;
}

.order-status-filter__count {
  display: inline-grid;
  min-width: 24px;
  height: 22px;
  place-items: center;
  border-radius: 999px;
  background: var(--chip-bg);
  font-size: 0.78rem;
  font-variant-numeric: tabular-nums;
  padding: 0 7px;
}

.order-status-filter__chip.is-selected .order-status-filter__count {
  background: #ffffff;
}

@include tones.order-status-tones('.order-status-filter__chip');
</style>
