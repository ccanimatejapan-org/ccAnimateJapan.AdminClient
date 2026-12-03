<script setup>
import { computed, useSlots } from 'vue'
import ActionIcon from '@/shared/components/ActionIcon.vue'

defineOptions({
  inheritAttrs: false,
})

// 給 icon（shared/constants/actionIcons.js 的名稱）就畫圖示；沒有放文字（default slot）時是只有圖示的方形按鈕，
// label 會變成 title（滑過提示）與 aria-label，一定要給。
const props = defineProps({
  icon: {
    type: String,
    default: '',
  },
  label: {
    type: String,
    default: '',
  },
  type: {
    type: String,
    default: 'button',
  },
  variant: {
    type: String,
    default: 'ghost',
  },
  pill: {
    type: Boolean,
    default: false,
  },
  danger: {
    type: Boolean,
    default: false,
  },
  elevated: {
    type: Boolean,
    default: false,
  },
})

const slots = useSlots()
const isIconOnly = computed(() => Boolean(props.icon) && !slots.default)
</script>

<template>
  <!-- $attrs 放在 title / aria-label 後面，呼叫端自己給的會蓋過 label -->
  <button
    :title="isIconOnly ? label || undefined : undefined"
    :aria-label="isIconOnly ? label || undefined : undefined"
    v-bind="$attrs"
    class="app-button"
    :class="[
      `app-button--${variant}`,
      {
        'app-button--pill': pill,
        'app-button--danger': danger,
        'app-button--elevated': elevated,
        'app-button--icon': isIconOnly,
      },
    ]"
    :type="type"
  >
    <ActionIcon v-if="icon" :name="icon" />
    <slot />
  </button>
</template>

<style scoped>
.app-button {
  display: inline-flex;
  min-height: 42px;
  align-items: center;
  justify-content: center;
  gap: 8px;
  border-radius: 8px;
  font-weight: 750;
  letter-spacing: 0;
  padding: 0 14px;
  white-space: nowrap;
}

/* 主要按鈕預設活動紅；其他模組用 style 覆寫 --app-button-accent / --app-button-accent-hover（例如商品綠） */
.app-button--primary {
  border: 0;
  background: var(--app-button-accent, #b84d55);
  color: #ffffff;
  padding: 0 18px;
}

.app-button--primary:hover:not(:disabled) {
  background: var(--app-button-accent-hover, #9d3e46);
}

.app-button--primary:disabled {
  opacity: 0.7;
}

.app-button--ghost {
  border: 1px solid #cbd6cf;
  background: #ffffff;
  color: #25352f;
}

.app-button--ghost:hover:not(:disabled) {
  border-color: #277867;
  color: #1f6154;
}

.app-button--pill {
  min-height: 44px;
  border-radius: 999px;
}

.app-button--pill.app-button--ghost {
  border-color: #eaded2;
  background: #fffdf9;
}

.app-button--pill.app-button--ghost:hover:not(:disabled) {
  border-color: #277867;
  background: #f0faf4;
  color: #1f6154;
}

.app-button--elevated.app-button--primary {
  box-shadow: 0 10px 22px rgb(184 77 85 / 18%);
}

.app-button--danger.app-button--ghost {
  border-color: #e7c5c7;
  background: #fff4f4;
  color: #9d3e46;
}

.app-button--danger.app-button--ghost:hover:not(:disabled) {
  border-color: #b84d55;
  background: #fff0f0;
  color: #9d3e46;
}

/* 按不了的按鈕不顯示但保留位置（例如第一頁的「上一頁」），呼叫端加 class="is-unavailable" 並保持 disabled */
.app-button.is-unavailable {
  visibility: hidden;
}

/* 只有圖示：正方形（pill 是圓形），寬高同按鈕高度 */
.app-button.app-button--icon {
  width: 42px;
  padding: 0;
}

.app-button.app-button--icon.app-button--pill {
  width: 44px;
}

.app-button--icon[aria-busy='true'] :deep(.action-icon) {
  animation: app-button-busy 1s ease-in-out infinite;
}

@keyframes app-button-busy {
  50% {
    opacity: 0.35;
  }
}

@media (prefers-reduced-motion: reduce) {
  .app-button--icon[aria-busy='true'] :deep(.action-icon) {
    animation: none;
  }
}

/* 按鈕內的圖示（文字按鈕前面的小圖示） */
.app-button :slotted(svg) {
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
