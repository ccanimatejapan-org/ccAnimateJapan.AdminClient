<script setup>
import IconActionButton from '@/shared/components/IconActionButton.vue'
import { formatUsageSummary, getAddressKindLabel } from '@/modules/systemCode/utils/systemCodeKinds'
import { isLastEnabledLocked } from '@/modules/systemCode/utils/systemCodeForm'

// 系統代碼列表：每列＝（作品才有的頭像）名稱 /（出貨方式才有的地址類型）/ 使用中數量 / 啟用開關 / 編輯。
// 已停用的列變淡且不能編輯（後端也會擋），要先用開關重新啟用。
// keepOneEnabled 的種類（出貨方式）最後一個啟用中的開關鎖住；判斷要看完整清單（allItems），不能看篩選後的 items。
const props = defineProps({
  kind: {
    type: Object,
    required: true,
  },
  items: {
    type: Array,
    required: true,
  },
  allItems: {
    type: Array,
    default: () => [],
  },
  isLoading: {
    type: Boolean,
    default: false,
  },
  emptyText: {
    type: String,
    default: '目前沒有資料。',
  },
  editingId: {
    type: Number,
    default: null,
  },
  mutatingId: {
    type: Number,
    default: null,
  },
})

const emit = defineEmits(['toggle', 'edit'])

const isLocked = (item) => isLastEnabledLocked(props.kind, item, props.allItems)

const getSwitchTitle = (item) => {
  if (isLocked(item)) return `至少要保留一個啟用中的${props.kind.label}，不能停用`
  return item.isEnabled ? '啟用中，點一下停用' : '已停用，點一下重新啟用'
}

// 鎖住時用 aria-disabled（不用 disabled），滑鼠移上去才看得到原因。
const onToggle = (item) => {
  if (isLocked(item)) return
  emit('toggle', item)
}
</script>

<template>
  <p v-if="!items.length" class="system-code-list__empty">
    {{ isLoading ? `正在讀取${kind.label}...` : emptyText }}
  </p>
  <ul v-else class="system-code-list">
    <li
      v-for="item in items"
      :key="item.id"
      class="system-code-row"
      :class="{ 'is-disabled': !item.isEnabled, 'is-editing': item.id === editingId }"
    >
      <span v-if="kind.hasImage" class="system-code-row__thumb">
        <img v-if="item.imageUrl" :src="item.imageUrl" alt="" loading="lazy" />
        <span v-else aria-hidden="true">{{ (item.name || '?').slice(0, 1) }}</span>
      </span>

      <span class="system-code-row__main">
        <span class="system-code-row__name">
          {{ item.name || `#${item.id}` }}
          <span
            v-if="kind.hasAddressKind && item.addressKind != null"
            class="system-code-row__chip"
            title="地址類型（固定，不能修改）"
          >
            {{ getAddressKindLabel(item.addressKind) }}
          </span>
          <span v-if="!item.isEnabled" class="system-code-row__badge">已停用</span>
        </span>
        <span class="system-code-row__usage">
          {{ formatUsageSummary(kind, item) }}
          <span v-if="isLocked(item)" class="system-code-row__lock">・最後一個啟用中，不能停用</span>
        </span>
      </span>

      <span class="system-code-row__actions">
        <button
          class="system-code-switch"
          type="button"
          role="switch"
          :aria-checked="item.isEnabled"
          :aria-label="`${item.isEnabled ? '停用' : '啟用'}${kind.label}：${item.name || `#${item.id}`}`"
          :title="getSwitchTitle(item)"
          :disabled="mutatingId === item.id"
          :aria-disabled="isLocked(item)"
          :aria-busy="mutatingId === item.id"
          @click="onToggle(item)"
        >
          <span class="system-code-switch__thumb" aria-hidden="true" />
        </button>
        <IconActionButton
          icon="edit"
          accent="#7a5bb0"
          :primary="item.id === editingId"
          :label="item.isEnabled ? `編輯${kind.label}：${item.name || `#${item.id}`}` : '已停用，請先啟用再編輯'"
          :disabled="!item.isEnabled"
          @click="$emit('edit', item)"
        />
      </span>
    </li>
  </ul>
</template>

<style scoped>
.system-code-list {
  display: grid;
  gap: 8px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.system-code-list__empty {
  margin: 0;
  border: 1px dashed #c9bdd6;
  border-radius: 12px;
  background: #faf8fc;
  color: #5c4e6e;
  font-weight: 650;
  padding: 22px 16px;
  text-align: center;
}

.system-code-row {
  display: flex;
  min-width: 0;
  align-items: center;
  gap: 14px;
  border: 1px solid #ddd3e8;
  border-radius: 12px;
  background: #ffffff;
  padding: 10px 12px 10px 14px;
  transition:
    border-color 0.15s ease,
    background 0.15s ease;
}

.system-code-row:hover {
  border-color: #c5b8d4;
  background: #fbf9fd;
}

.system-code-row.is-editing {
  border-color: #7a5bb0;
  box-shadow: 0 0 0 3px rgb(122 91 176 / 14%);
}

.system-code-row.is-disabled {
  border-style: dashed;
  background: #f6f5f7;
}

.system-code-row.is-disabled .system-code-row__thumb,
.system-code-row.is-disabled .system-code-row__main {
  opacity: 0.55;
}

.system-code-row__thumb {
  display: grid;
  width: 44px;
  height: 44px;
  flex: 0 0 auto;
  place-items: center;
  overflow: hidden;
  border: 1px solid #c9bdd6;
  border-radius: 999px;
  background: #f4f0f8;
  color: #4c1d95;
  font-weight: 800;
}

.system-code-row__thumb img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.system-code-row__main {
  display: grid;
  min-width: 0;
  flex: 1 1 auto;
  gap: 2px;
}

.system-code-row__name {
  display: flex;
  min-width: 0;
  align-items: center;
  gap: 8px;
  color: #1e1033;
  font-weight: 800;
  overflow-wrap: anywhere;
}

.system-code-row__badge {
  flex: 0 0 auto;
  border: 1px solid #d6d1dc;
  border-radius: 999px;
  background: #ecebee;
  color: #5b5563;
  font-size: 0.74rem;
  font-weight: 800;
  padding: 1px 8px;
}

.system-code-row__chip {
  flex: 0 0 auto;
  border: 1px solid #d8cbe8;
  border-radius: 999px;
  background: #f4f0f8;
  color: #4c1d95;
  font-size: 0.74rem;
  font-weight: 800;
  padding: 1px 8px;
}

.system-code-row__usage {
  color: #6f6280;
  font-size: 0.84rem;
  font-weight: 650;
}

.system-code-row__lock {
  color: #8a5a12;
}

.system-code-row__actions {
  display: flex;
  flex: 0 0 auto;
  align-items: center;
  gap: 12px;
}

/* 開關：開＝紫色、圓點在右；關＝灰色、圓點在左 */
.system-code-switch {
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

.system-code-switch[aria-checked='true'] {
  background: #6d28d9;
}

.system-code-switch__thumb {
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

.system-code-switch[aria-checked='true'] .system-code-switch__thumb {
  transform: translateX(20px);
}

.system-code-switch:focus-visible {
  outline: 2px solid #6d28d9;
  outline-offset: 2px;
}

.system-code-switch:disabled {
  cursor: progress;
  opacity: 0.6;
}

.system-code-switch[aria-disabled='true'] {
  cursor: not-allowed;
  opacity: 0.5;
}

@media (prefers-reduced-motion: reduce) {
  .system-code-row,
  .system-code-switch,
  .system-code-switch__thumb {
    transition: none;
  }
}

@media (max-width: 560px) {
  .system-code-row {
    gap: 10px;
    padding: 10px;
  }

  .system-code-row__actions {
    gap: 8px;
  }
}
</style>
