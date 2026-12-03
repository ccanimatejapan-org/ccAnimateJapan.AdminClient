<script setup>
import ActionIcon from '@/shared/components/ActionIcon.vue'

// 表格每列的動作按鈕：只有圖示，名稱放 title（滑過提示）與 aria-label。
// 外觀和詳細資料抽屜底部的 .drawer-action 一致（白底框線；primary 用模組色實心）。
// 模組色用 accent 傳入（活動紅、商品綠、訂單橘、許願池藍…）。
defineOptions({
  inheritAttrs: false,
})

defineProps({
  icon: {
    type: String,
    required: true,
  },
  label: {
    type: String,
    required: true,
  },
  primary: {
    type: Boolean,
    default: false,
  },
  accent: {
    type: String,
    default: '#277867',
  },
})
</script>

<template>
  <button
    :title="label"
    :aria-label="label"
    v-bind="$attrs"
    class="icon-action-button"
    :class="{ 'icon-action-button--primary': primary }"
    type="button"
    :style="{ '--icon-action-accent': accent }"
  >
    <ActionIcon :name="icon" />
  </button>
</template>

<style scoped>
.icon-action-button {
  display: inline-grid;
  width: 36px;
  height: 36px;
  flex: 0 0 auto;
  place-items: center;
  border: 1px solid #d6dfd9;
  border-radius: 10px;
  background: #ffffff;
  color: #3d4b45;
  cursor: pointer;
  padding: 0;
}

.icon-action-button:hover:not(:disabled) {
  border-color: var(--icon-action-accent);
  background: #f1f4f2;
  color: var(--icon-action-accent);
}

.icon-action-button--primary {
  border-color: var(--icon-action-accent);
  background: var(--icon-action-accent);
  color: #ffffff;
}

.icon-action-button--primary:hover:not(:disabled) {
  background: color-mix(in srgb, var(--icon-action-accent) 84%, #000000);
  color: #ffffff;
}

.icon-action-button:focus-visible {
  outline: 2px solid var(--icon-action-accent);
  outline-offset: 2px;
}

.icon-action-button:disabled {
  cursor: not-allowed;
  opacity: 0.45;
}
</style>
