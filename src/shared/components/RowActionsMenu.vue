<script setup>
import { nextTick, onBeforeUnmount, ref } from 'vue'

// 表格每列的「⋯」操作選單。選單用 Teleport 放到 body、以 fixed 定位，
// 才不會被表格外框的 overflow 裁掉；捲動或縮放視窗時直接關閉，不追位置。
// items: [{ key, label, danger?, disabled? }]；危險動作（刪除、停用）請放最後一個並標 danger。
const props = defineProps({
  items: {
    type: Array,
    required: true,
  },
  // 觸發鈕的無障礙名稱，例如「訂單 CJ2026… 的操作」
  label: {
    type: String,
    default: '更多操作',
  },
  accent: {
    type: String,
    default: '#277867',
  },
})

const emit = defineEmits(['select'])

const MENU_GAP = 4
const VIEWPORT_MARGIN = 8

const isOpen = ref(false)
const triggerEl = ref(null)
const menuEl = ref(null)
const menuStyle = ref({})
const menuId = `row-actions-${Math.random().toString(36).slice(2, 10)}`

const getItemButtons = () => [...(menuEl.value?.querySelectorAll('button:not([disabled])') || [])]

const focusItem = (index) => {
  const buttons = getItemButtons()
  if (!buttons.length) return
  // preventScroll：選單是 fixed 定位，不需要捲動；否則捲動事件會把剛開的選單關掉
  buttons[(index + buttons.length) % buttons.length].focus({ preventScroll: true })
}

const positionMenu = () => {
  const trigger = triggerEl.value?.getBoundingClientRect()
  const menu = menuEl.value
  if (!trigger || !menu) return

  const { innerHeight, innerWidth } = window
  const menuHeight = menu.offsetHeight
  const menuWidth = menu.offsetWidth
  const fitsBelow = trigger.bottom + MENU_GAP + menuHeight <= innerHeight - VIEWPORT_MARGIN
  const top = fitsBelow
    ? trigger.bottom + MENU_GAP
    : Math.max(VIEWPORT_MARGIN, trigger.top - MENU_GAP - menuHeight)
  // 右緣對齊觸發鈕，超出左邊界時往右推
  const left = Math.min(
    Math.max(VIEWPORT_MARGIN, trigger.right - menuWidth),
    innerWidth - VIEWPORT_MARGIN - menuWidth,
  )

  menuStyle.value = { top: `${top}px`, left: `${left}px` }
}

const onDocumentPointerDown = (event) => {
  if (menuEl.value?.contains(event.target) || triggerEl.value?.contains(event.target)) return
  close()
}

const onViewportChange = () => close()

const addListeners = () => {
  document.addEventListener('pointerdown', onDocumentPointerDown, true)
  window.addEventListener('scroll', onViewportChange, true)
  window.addEventListener('resize', onViewportChange)
}

const removeListeners = () => {
  document.removeEventListener('pointerdown', onDocumentPointerDown, true)
  window.removeEventListener('scroll', onViewportChange, true)
  window.removeEventListener('resize', onViewportChange)
}

const open = async (focusIndex = 0) => {
  if (isOpen.value) return
  isOpen.value = true
  // 先用畫面外的位置算出選單尺寸，再放到正確位置
  menuStyle.value = { top: '-9999px', left: '-9999px' }
  await nextTick()
  positionMenu()
  await nextTick()
  if (!isOpen.value) return
  addListeners()
  focusItem(focusIndex)
}

const close = ({ restoreFocus = false } = {}) => {
  if (!isOpen.value) return
  isOpen.value = false
  removeListeners()
  if (restoreFocus) triggerEl.value?.focus()
}

const toggle = () => (isOpen.value ? close() : open())

const onTriggerKeydown = (event) => {
  if (event.key === 'ArrowDown') {
    event.preventDefault()
    open(0)
  } else if (event.key === 'ArrowUp') {
    event.preventDefault()
    open(-1)
  }
}

const onMenuKeydown = (event) => {
  const buttons = getItemButtons()
  const currentIndex = buttons.indexOf(document.activeElement)

  if (event.key === 'ArrowDown') {
    event.preventDefault()
    focusItem(currentIndex + 1)
  } else if (event.key === 'ArrowUp') {
    event.preventDefault()
    focusItem(currentIndex - 1)
  } else if (event.key === 'Home') {
    event.preventDefault()
    focusItem(0)
  } else if (event.key === 'End') {
    event.preventDefault()
    focusItem(-1)
  } else if (event.key === 'Escape') {
    event.preventDefault()
    event.stopPropagation()
    close({ restoreFocus: true })
  } else if (event.key === 'Tab') {
    close({ restoreFocus: true })
  }
}

// 先關選單、焦點回觸發鈕，再通知頁面（頁面通常會開 Dialog，Dialog 關閉後焦點能回到這列）
const selectItem = (item) => {
  if (item.disabled) return
  close({ restoreFocus: true })
  emit('select', item.key)
}

onBeforeUnmount(removeListeners)

defineExpose({ close })
</script>

<template>
  <button
    ref="triggerEl"
    class="row-actions-trigger"
    type="button"
    :style="{ '--row-actions-accent': props.accent }"
    :aria-label="label"
    :title="label"
    aria-haspopup="menu"
    :aria-expanded="isOpen"
    :aria-controls="isOpen ? menuId : undefined"
    @click="toggle"
    @keydown="onTriggerKeydown"
  >
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="5" cy="12" r="1.6" />
      <circle cx="12" cy="12" r="1.6" />
      <circle cx="19" cy="12" r="1.6" />
    </svg>
  </button>

  <Teleport to="body">
    <div
      v-if="isOpen"
      :id="menuId"
      ref="menuEl"
      class="row-actions-menu"
      role="menu"
      :aria-label="label"
      :style="{ ...menuStyle, '--row-actions-accent': props.accent }"
      @keydown="onMenuKeydown"
    >
      <button
        v-for="item in items"
        :key="item.key"
        class="row-actions-item"
        :class="{ 'row-actions-item--danger': item.danger }"
        type="button"
        role="menuitem"
        :disabled="item.disabled"
        @click="selectItem(item)"
      >
        {{ item.label }}
      </button>
    </div>
  </Teleport>
</template>

<style scoped>
.row-actions-trigger {
  display: inline-grid;
  width: 38px;
  height: 38px;
  place-items: center;
  border: 1px solid #e3ddd6;
  border-radius: 10px;
  background: #ffffff;
  color: #4b4540;
  cursor: pointer;
  padding: 0;
}

.row-actions-trigger:hover,
.row-actions-trigger[aria-expanded='true'] {
  border-color: var(--row-actions-accent);
  color: var(--row-actions-accent);
}

.row-actions-trigger:focus-visible {
  outline: 2px solid var(--row-actions-accent);
  outline-offset: 2px;
}

.row-actions-trigger svg {
  width: 20px;
  height: 20px;
  fill: currentColor;
}

.row-actions-menu {
  position: fixed;
  z-index: 40;
  display: grid;
  min-width: 152px;
  border: 1px solid #e3ddd6;
  border-radius: 12px;
  background: #ffffff;
  box-shadow: 0 16px 40px rgb(34 28 22 / 16%);
  padding: 6px;
}

.row-actions-item {
  display: flex;
  min-height: 38px;
  align-items: center;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: #2a2521;
  cursor: pointer;
  font: inherit;
  font-size: 0.9rem;
  font-weight: 750;
  padding: 0 12px;
  text-align: left;
  white-space: nowrap;
}

.row-actions-item:hover:not(:disabled),
.row-actions-item:focus-visible {
  background: #f6f2ee;
  color: var(--row-actions-accent);
  outline: none;
}

.row-actions-item--danger {
  margin-top: 4px;
  border-top: 1px solid #f0e8e1;
  border-radius: 0 0 8px 8px;
  color: #b3343f;
}

.row-actions-item--danger:hover:not(:disabled),
.row-actions-item--danger:focus-visible {
  background: #fff1f2;
  color: #9d2733;
}

.row-actions-item:disabled {
  cursor: not-allowed;
  opacity: 0.5;
}
</style>
