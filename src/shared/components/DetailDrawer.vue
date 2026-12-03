<script setup>
import { nextTick, onMounted, onUnmounted, ref } from 'vue'
import ActionIcon from '@/shared/components/ActionIcon.vue'

// 列表的「詳細資料」抽屜外框（右側滑出）：標題、上一筆 / 下一筆、關閉、Esc、焦點管理。
// 內容放預設 slot，按鈕放 actions slot（用 .drawer-action / .drawer-action--primary 套樣式，只放 <ActionIcon>，
// 名稱給 title + aria-label；按不了的按鈕用 v-if 拿掉，不要只 disabled）。
// inline：不蓋住頁面、直接排在版面裡的側欄（寬螢幕的訂單明細）。不鎖焦點、不搶焦點，
// Esc 只在焦點位於側欄內時關閉（避免同時開著的表單視窗按 Esc 連側欄一起關掉）。
const props = defineProps({
  title: {
    type: String,
    required: true,
  },
  eyebrow: {
    type: String,
    default: '',
  },
  // 模組代表色：activity 紅、product / inventory 綠
  accent: {
    type: String,
    default: '#277867',
  },
  hasPrevious: {
    type: Boolean,
    default: false,
  },
  hasNext: {
    type: Boolean,
    default: false,
  },
  positionLabel: {
    type: String,
    default: '',
  },
  labelledById: {
    type: String,
    default: 'detail-drawer-title',
  },
  inline: {
    type: Boolean,
    default: false,
  },
})

const emit = defineEmits(['close', 'previous', 'next'])

const panelEl = ref(null)
const closeButtonEl = ref(null)
let previouslyFocused = null

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

// Tab 只在抽屜內循環，避免焦點跑到後面被遮住的列表
const trapFocus = (event) => {
  const focusable = [...(panelEl.value?.querySelectorAll(FOCUSABLE_SELECTOR) || [])]
  if (!focusable.length) return

  const first = focusable[0]
  const last = focusable[focusable.length - 1]

  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault()
    last.focus()
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault()
    first.focus()
  }
}

const onKeydown = (event) => {
  if (event.key === 'Escape') {
    event.preventDefault()
    emit('close')
  } else if (event.key === 'Tab') {
    trapFocus(event)
  }
}

const onInlineKeydown = (event) => {
  if (!props.inline || event.key !== 'Escape') return
  event.preventDefault()
  emit('close')
}

const onBackdropClick = () => {
  if (!props.inline) emit('close')
}

onMounted(async () => {
  if (props.inline) return
  previouslyFocused = document.activeElement
  document.addEventListener('keydown', onKeydown)
  await nextTick()
  closeButtonEl.value?.focus()
})

onUnmounted(() => {
  if (props.inline) return
  document.removeEventListener('keydown', onKeydown)
  // 關閉後焦點回到原本點的名稱；若該元素已不在畫面上（例如換頁）就不處理。
  // 焦點已經被別的元件接走（例如抽屜因為開表單視窗而收起）也不搶回來。
  const active = document.activeElement
  const focusWasLost = !active || active === document.body || panelEl.value?.contains(active)
  if (focusWasLost && previouslyFocused?.isConnected && typeof previouslyFocused.focus === 'function') {
    previouslyFocused.focus()
  }
})
</script>

<template>
  <div
    class="detail-drawer-backdrop"
    :class="{ 'detail-drawer-backdrop--inline': inline }"
    @click.self="onBackdropClick"
  >
    <aside
      ref="panelEl"
      class="detail-drawer"
      :class="{ 'detail-drawer--inline': inline }"
      :role="inline ? undefined : 'dialog'"
      :aria-modal="inline ? undefined : 'true'"
      :aria-labelledby="labelledById"
      :style="{ '--drawer-accent': accent }"
      @keydown="onInlineKeydown"
    >
      <header class="detail-drawer__header">
        <div class="detail-drawer__heading">
          <p v-if="eyebrow" class="detail-drawer__eyebrow">{{ eyebrow }}</p>
          <h2 :id="labelledById">{{ title }}</h2>
        </div>
        <button
          ref="closeButtonEl"
          class="detail-drawer__icon-button"
          type="button"
          aria-label="關閉詳細資料"
          title="關閉（Esc）"
          @click="$emit('close')"
        >
          <ActionIcon name="close" />
        </button>
      </header>

      <div class="detail-drawer__body">
        <slot />
      </div>

      <footer class="detail-drawer__footer">
        <div class="detail-drawer__actions">
          <slot name="actions" />
        </div>
        <!-- 按不了的按鈕不顯示：第一筆沒有「上一筆」、最後一筆沒有「下一筆」，只有一筆時整組不出現。
             用 visibility 藏起來（保留位置，筆數不會左右跳），同時保持 disabled，Tab 也不會停在上面。 -->
        <div v-if="hasPrevious || hasNext" class="detail-drawer__pager">
          <button
            class="detail-drawer__icon-button"
            :class="{ 'is-unavailable': !hasPrevious }"
            type="button"
            aria-label="上一筆"
            title="上一筆"
            :disabled="!hasPrevious"
            @click="$emit('previous')"
          >
            <ActionIcon name="chevronLeft" />
          </button>
          <span v-if="positionLabel" class="detail-drawer__position">{{ positionLabel }}</span>
          <button
            class="detail-drawer__icon-button"
            :class="{ 'is-unavailable': !hasNext }"
            type="button"
            aria-label="下一筆"
            title="下一筆"
            :disabled="!hasNext"
            @click="$emit('next')"
          >
            <ActionIcon name="chevronRight" />
          </button>
        </div>
      </footer>
    </aside>
  </div>
</template>

<style scoped>
.detail-drawer-backdrop {
  position: fixed;
  inset: 0;
  z-index: 30;
  display: flex;
  justify-content: flex-end;
  background: rgb(19 32 28 / 38%);
}

.detail-drawer {
  --drawer-accent: #277867;
  display: grid;
  width: min(500px, 100vw);
  height: 100%;
  grid-template-rows: auto minmax(0, 1fr) auto;
  border-left: 4px solid var(--drawer-accent);
  background: #ffffff;
  box-shadow: -24px 0 60px rgb(19 32 28 / 22%);
  animation: detail-drawer-in 180ms ease-out;
}

@keyframes detail-drawer-in {
  from {
    transform: translateX(32px);
    opacity: 0;
  }
}

.detail-drawer__header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 14px;
  border-bottom: 1px solid #e6ece8;
  padding: 20px 22px 16px;
}

.detail-drawer__heading {
  min-width: 0;
}

.detail-drawer__eyebrow {
  margin: 0 0 4px;
  color: var(--drawer-accent);
  font-size: 0.76rem;
  font-weight: 800;
  letter-spacing: 0.08em;
}

.detail-drawer__heading h2 {
  margin: 0;
  color: #13201c;
  font-size: 1.25rem;
  line-height: 1.35;
  overflow-wrap: anywhere;
  text-wrap: balance;
}

.detail-drawer__body {
  display: grid;
  align-content: start;
  gap: 18px;
  overflow-y: auto;
  padding: 18px 22px 22px;
}

.detail-drawer__footer {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  border-top: 1px solid #e6ece8;
  background: #fafcfb;
  padding: 14px 22px;
}

.detail-drawer__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.detail-drawer__pager {
  display: flex;
  align-items: center;
  margin-left: auto;
  gap: 6px;
}

.detail-drawer__position {
  min-width: 56px;
  color: #59665f;
  font-size: 0.86rem;
  font-variant-numeric: tabular-nums;
  font-weight: 700;
  text-align: center;
}

.detail-drawer__icon-button {
  display: grid;
  width: 36px;
  height: 36px;
  flex: 0 0 auto;
  place-items: center;
  border: 1px solid #d6dfd9;
  border-radius: 10px;
  background: #ffffff;
  color: #25352f;
  padding: 0;
}

.detail-drawer__icon-button:hover:not(:disabled) {
  border-color: var(--drawer-accent);
  color: var(--drawer-accent);
}

.detail-drawer__icon-button:disabled {
  cursor: not-allowed;
  opacity: 0.4;
}

.detail-drawer__icon-button.is-unavailable {
  visibility: hidden;
}

.detail-drawer__icon-button:focus-visible,
:slotted(.drawer-action:focus-visible) {
  outline: 2px solid var(--drawer-accent);
  outline-offset: 2px;
}

.detail-drawer__icon-button svg {
  width: 18px;
  height: 18px;
  fill: none;
  stroke: currentColor;
  stroke-linecap: round;
  stroke-linejoin: round;
  stroke-width: 2;
}

/* 底部動作按鈕只放圖示（<ActionIcon>）；名稱放在按鈕的 title 與 aria-label。按不了的按鈕不要放進來。 */
:slotted(.drawer-action) {
  display: inline-grid;
  width: 40px;
  height: 40px;
  place-items: center;
  border: 1px solid #d6dfd9;
  border-radius: 10px;
  background: #ffffff;
  color: #25352f;
  cursor: pointer;
  padding: 0;
}

:slotted(.drawer-action:hover:not(:disabled)) {
  border-color: var(--drawer-accent);
  color: var(--drawer-accent);
}

:slotted(.drawer-action--primary) {
  border-color: var(--drawer-accent);
  background: var(--drawer-accent);
  color: #ffffff;
}

:slotted(.drawer-action--primary:hover:not(:disabled)) {
  color: #ffffff;
  filter: brightness(0.92);
}

:slotted(.drawer-action:disabled) {
  cursor: not-allowed;
  opacity: 0.6;
}

@media (max-width: 560px) {
  .detail-drawer__header,
  .detail-drawer__body,
  .detail-drawer__footer {
    padding-inline: 16px;
  }
}

/* inline：排在版面裡的側欄，不蓋背景；高度跟著內容，最高到視窗高度（內容在 body 內捲動） */
.detail-drawer-backdrop--inline {
  position: static;
  z-index: auto;
  display: block;
  min-width: 0;
  background: none;
}

.detail-drawer--inline {
  width: 100%;
  height: auto;
  max-height: calc(100vh - 32px);
  overflow: hidden;
  border: 1px solid #eaded2;
  border-left: 4px solid var(--drawer-accent);
  border-radius: 18px;
  box-shadow: 0 18px 44px rgb(114 74 56 / 10%);
  animation: none;
}

@media (prefers-reduced-motion: reduce) {
  .detail-drawer {
    animation: none;
  }
}
</style>
