<script setup>
// 啟用 / 停用開關（role="switch"）：點了只 emit toggle，由頁面打 API；成功才改 checked，失敗就維持原值（看起來就是彈回原位）。
// busy＝切換中（鎖住、游標轉圈）；locked＝不能切換但要讓滑鼠看得到原因（用 aria-disabled，不用 disabled，title 才會顯示）。
// 開＝accent（各模組代表色），關＝灰色。系統代碼頁、優惠券頁共用。
const props = defineProps({
  checked: {
    type: Boolean,
    default: false,
  },
  label: {
    type: String,
    required: true,
  },
  title: {
    type: String,
    default: '',
  },
  busy: {
    type: Boolean,
    default: false,
  },
  locked: {
    type: Boolean,
    default: false,
  },
  accent: {
    type: String,
    default: '#6d28d9',
  },
})

const emit = defineEmits(['toggle'])

const onClick = () => {
  if (props.busy || props.locked) return
  emit('toggle')
}
</script>

<template>
  <button
    class="toggle-switch"
    type="button"
    role="switch"
    :aria-checked="checked"
    :aria-label="label"
    :title="title || undefined"
    :disabled="busy"
    :aria-disabled="locked"
    :aria-busy="busy"
    :style="{ '--toggle-accent': accent }"
    @click="onClick"
  >
    <span class="toggle-switch__thumb" aria-hidden="true" />
  </button>
</template>

<style scoped>
/* 開：accent、圓點在右；關：灰色、圓點在左 */
.toggle-switch {
  position: relative;
  width: 46px;
  height: 26px;
  flex: 0 0 auto;
  border: 0;
  border-radius: 999px;
  background: #c4bfca;
  cursor: pointer;
  padding: 0;
  transition: background 0.18s ease;
}

.toggle-switch[aria-checked='true'] {
  background: var(--toggle-accent);
}

.toggle-switch__thumb {
  position: absolute;
  top: 3px;
  left: 3px;
  width: 20px;
  height: 20px;
  border-radius: 999px;
  background: #ffffff;
  box-shadow: 0 1px 3px rgb(30 16 51 / 30%);
  transition: transform 0.18s ease;
}

.toggle-switch[aria-checked='true'] .toggle-switch__thumb {
  transform: translateX(20px);
}

.toggle-switch:focus-visible {
  outline: 2px solid var(--toggle-accent);
  outline-offset: 2px;
}

.toggle-switch:disabled {
  cursor: progress;
  opacity: 0.6;
}

.toggle-switch[aria-disabled='true'] {
  cursor: not-allowed;
  opacity: 0.5;
}

@media (prefers-reduced-motion: reduce) {
  .toggle-switch,
  .toggle-switch__thumb {
    transition: none;
  }
}
</style>
