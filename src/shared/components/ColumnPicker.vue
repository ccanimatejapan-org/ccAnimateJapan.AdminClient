<script setup>
import { nextTick, onBeforeUnmount, ref } from 'vue'
import ActionIcon from '@/shared/components/ActionIcon.vue'

// 列表的「欄位」選單：勾選要顯示在表格上的欄位（設定由 useColumnPreferences 記在瀏覽器）。
// 面板用 Teleport 放到 body、fixed 定位，不會被卡片或表格外框的 overflow 裁掉；
// 頁面捲動或縮放視窗時直接關閉，不追位置（和 RowActionsMenu 相同做法）。
// options: [{ key, label, visible }]
const props = defineProps({
  options: {
    type: Array,
    required: true,
  },
  hasCustom: {
    type: Boolean,
    default: false,
  },
  accent: {
    type: String,
    default: '#277867',
  },
  // 觸發鈕的無障礙名稱，例如「商品列表顯示欄位」
  label: {
    type: String,
    default: '選擇顯示欄位',
  },
})

const emit = defineEmits(['toggle', 'reset'])

const PANEL_GAP = 6
const VIEWPORT_MARGIN = 8

const isOpen = ref(false)
const triggerEl = ref(null)
const panelEl = ref(null)
const panelStyle = ref({})
const panelId = `column-picker-${Math.random().toString(36).slice(2, 10)}`

const positionPanel = () => {
  const trigger = triggerEl.value?.getBoundingClientRect()
  const panel = panelEl.value
  if (!trigger || !panel) return

  const { innerHeight, innerWidth } = window
  const panelHeight = panel.offsetHeight
  const panelWidth = panel.offsetWidth
  const fitsBelow = trigger.bottom + PANEL_GAP + panelHeight <= innerHeight - VIEWPORT_MARGIN
  const top = fitsBelow
    ? trigger.bottom + PANEL_GAP
    : Math.max(VIEWPORT_MARGIN, trigger.top - PANEL_GAP - panelHeight)
  const left = Math.min(
    Math.max(VIEWPORT_MARGIN, trigger.right - panelWidth),
    innerWidth - VIEWPORT_MARGIN - panelWidth,
  )

  panelStyle.value = { top: `${top}px`, left: `${left}px` }
}

const onDocumentPointerDown = (event) => {
  if (panelEl.value?.contains(event.target) || triggerEl.value?.contains(event.target)) return
  close()
}

const onViewportScroll = (event) => {
  if (panelEl.value?.contains(event.target)) return
  close()
}
const onViewportResize = () => close()

const addListeners = () => {
  document.addEventListener('pointerdown', onDocumentPointerDown, true)
  window.addEventListener('scroll', onViewportScroll, true)
  window.addEventListener('resize', onViewportResize)
}

const removeListeners = () => {
  document.removeEventListener('pointerdown', onDocumentPointerDown, true)
  window.removeEventListener('scroll', onViewportScroll, true)
  window.removeEventListener('resize', onViewportResize)
}

const open = async () => {
  if (isOpen.value) return
  isOpen.value = true
  panelStyle.value = { top: '-9999px', left: '-9999px' }
  await nextTick()
  positionPanel()
  await nextTick()
  if (!isOpen.value) return
  addListeners()
  panelEl.value?.querySelector('input')?.focus({ preventScroll: true })
}

const close = ({ restoreFocus = false } = {}) => {
  if (!isOpen.value) return
  isOpen.value = false
  removeListeners()
  if (restoreFocus) triggerEl.value?.focus()
}

const toggle = () => (isOpen.value ? close() : open())

const onPanelKeydown = (event) => {
  if (event.key === 'Escape') {
    event.preventDefault()
    event.stopPropagation()
    close({ restoreFocus: true })
  }
}

// 焦點離開面板（Tab 出去）就關閉
const onPanelFocusOut = (event) => {
  const next = event.relatedTarget
  if (!next || panelEl.value?.contains(next) || triggerEl.value?.contains(next)) return
  close()
}

onBeforeUnmount(removeListeners)
</script>

<template>
  <button
    ref="triggerEl"
    class="column-picker-trigger"
    :class="{ 'is-custom': hasCustom }"
    type="button"
    :style="{ '--column-picker-accent': props.accent }"
    :aria-label="label"
    :title="label"
    aria-haspopup="dialog"
    :aria-expanded="isOpen"
    :aria-controls="isOpen ? panelId : undefined"
    @click="toggle"
  >
    <ActionIcon name="columns" />
    <span v-if="hasCustom" class="column-picker-dot" aria-hidden="true" />
  </button>

  <Teleport to="body">
    <div
      v-if="isOpen"
      :id="panelId"
      ref="panelEl"
      class="column-picker-panel"
      role="dialog"
      :aria-label="label"
      :style="{ ...panelStyle, '--column-picker-accent': props.accent }"
      @keydown="onPanelKeydown"
      @focusout="onPanelFocusOut"
    >
      <p class="column-picker-title">顯示欄位</p>
      <p class="column-picker-hint">沒勾的欄位仍可在點名稱開啟的詳細資料查看。</p>
      <label v-for="option in options" :key="option.key" class="column-picker-option">
        <input
          type="checkbox"
          :checked="option.visible"
          @change="emit('toggle', option.key, $event.target.checked)"
        />
        <span>{{ option.label }}</span>
      </label>
      <button
        class="column-picker-reset"
        type="button"
        :disabled="!hasCustom"
        @click="emit('reset')"
      >
        恢復預設
      </button>
    </div>
  </Teleport>
</template>

<style scoped>
/* 只有圖示（名稱在 title / aria-label），和列表上其他圖示按鈕同尺寸 */
.column-picker-trigger {
  position: relative;
  display: inline-grid;
  width: 42px;
  height: 42px;
  flex: 0 0 auto;
  place-items: center;
  border: 1px solid #d6dfd9;
  border-radius: 999px;
  background: #ffffff;
  color: #3d4b45;
  cursor: pointer;
  padding: 0;
}

.column-picker-trigger:hover,
.column-picker-trigger[aria-expanded='true'],
.column-picker-trigger.is-custom {
  border-color: var(--column-picker-accent);
  color: var(--column-picker-accent);
}

.column-picker-trigger:focus-visible {
  outline: 2px solid var(--column-picker-accent);
  outline-offset: 2px;
}

.column-picker-dot {
  position: absolute;
  top: 5px;
  right: 5px;
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--column-picker-accent);
}

.column-picker-panel {
  position: fixed;
  z-index: 40;
  display: grid;
  width: min(260px, calc(100vw - 16px));
  max-height: min(420px, calc(100vh - 16px));
  overflow-y: auto;
  gap: 2px;
  border: 1px solid #e3ddd6;
  border-radius: 12px;
  background: #ffffff;
  box-shadow: 0 16px 40px rgb(34 28 22 / 16%);
  padding: 10px;
}

.column-picker-title {
  margin: 0;
  color: #2a2521;
  font-size: 0.9rem;
  font-weight: 900;
  padding: 2px 6px;
}

.column-picker-hint {
  margin: 0 0 6px;
  color: #7a716a;
  font-size: 0.78rem;
  line-height: 1.45;
  padding: 0 6px;
}

.column-picker-option {
  display: flex;
  min-height: 36px;
  align-items: center;
  gap: 10px;
  border-radius: 8px;
  color: #2a2521;
  cursor: pointer;
  font-size: 0.9rem;
  font-weight: 750;
  padding: 0 8px;
}

.column-picker-option:hover {
  background: #f6f2ee;
}

.column-picker-option input {
  width: 16px;
  height: 16px;
  accent-color: var(--column-picker-accent);
}

.column-picker-reset {
  min-height: 34px;
  margin-top: 6px;
  border: 0;
  border-top: 1px solid #f0e8e1;
  border-radius: 0 0 8px 8px;
  background: transparent;
  color: var(--column-picker-accent);
  cursor: pointer;
  font: inherit;
  font-size: 0.86rem;
  font-weight: 850;
}

.column-picker-reset:disabled {
  color: #b5ada6;
  cursor: not-allowed;
}
</style>
