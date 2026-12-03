<script setup>
import { ACTION_ICON_PATHS } from '@/shared/constants/actionIcons'

// 動作按鈕的線條圖示（路徑在 shared/constants/actionIcons.js）。只是裝飾，名稱請放在按鈕的 title / aria-label。
defineProps({
  name: {
    type: String,
    required: true,
  },
})
</script>

<template>
  <svg class="action-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
    <path v-for="d in ACTION_ICON_PATHS[name] || []" :key="d" :d="d" />
  </svg>
</template>

<style scoped>
.action-icon {
  width: 18px;
  height: 18px;
  flex: 0 0 auto;
  fill: none;
  stroke: currentColor;
  stroke-linecap: round;
  stroke-linejoin: round;
  stroke-width: 2;
}
</style>
