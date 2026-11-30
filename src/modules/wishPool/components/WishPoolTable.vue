<script setup>
import { computed } from 'vue'
import WishPoolDetailDrawer from '@/modules/wishPool/components/WishPoolDetailDrawer.vue'
import ActionIcon from '@/shared/components/ActionIcon.vue'
import IconActionButton from '@/shared/components/IconActionButton.vue'
import {
  getWishPoolDecisionBadgeClass,
  getWishPoolDecisionLabel,
  WISH_POOL_DECISIONS,
} from '@/modules/wishPool/utils/wishPoolDecisions'
import { createWishPoolTableColumns } from '@/modules/wishPool/utils/wishPoolTableColumns'
import { useDetailDrawer } from '@/shared/composables/useDetailDrawer'
import { useDialogScrollLock } from '@/shared/composables/useDialogScrollLock'
import { useTableSort } from '@/shared/composables/useTableSort'
import { getColumnCellText, getVisibleColumns } from '@/shared/utils/tableColumns'

const props = defineProps({
  items: {
    type: Array,
    required: true,
  },
  isLoading: {
    type: Boolean,
    default: false,
  },
  updatingId: {
    type: [Number, String],
    default: null,
  },
  formatDateTime: {
    type: Function,
    required: true,
  },
  // 頁面套用「欄位」自選後的欄位定義（useColumnPreferences）；沒給就用預設欄位
  columns: {
    type: Array,
    default: null,
  },
})

const emit = defineEmits(['update-decision'])

const defaultColumns = createWishPoolTableColumns()
const visibleColumns = computed(() => getVisibleColumns(props.columns || defaultColumns))
const {
  sortedItems,
  isSortActive,
  toggleSort,
  getSortAriaSort,
  getSortButtonLabel,
  getSortIndicator,
} = useTableSort(computed(() => props.items), defaultColumns, { key: 'createdAt', direction: 'desc' })

const decisions = [
  { value: WISH_POOL_DECISIONS.OPENED, label: '已開團', icon: 'check' },
  { value: WISH_POOL_DECISIONS.NOT_OPENED, label: '不開團', icon: 'ban' },
]

// 排序在這個元件內，所以詳細資料抽屜也放這裡（上一筆 / 下一筆照目前排序）
const {
  selectedItem: detailItem,
  isDetailOpen,
  hasPrevious,
  hasNext,
  positionLabel,
  openDetail,
  closeDetail,
  showPrevious,
  showNext,
} = useDetailDrawer(sortedItems)
useDialogScrollLock(isDetailOpen)

// 先關抽屜再交給頁面開確認視窗，避免兩層疊在一起
const updateDecisionFromDetail = (decision) => {
  const item = detailItem.value
  closeDetail()
  if (item) emit('update-decision', item, decision)
}
</script>

<template>
  <div class="wp-table-wrap">
    <table class="wp-table">
      <thead>
        <tr>
          <th
            v-for="column in visibleColumns"
            :key="column.key"
            :class="`col-${column.key}`"
            :aria-sort="getSortAriaSort(column)"
          >
            <button
              v-if="column.sortable"
              class="table-sort-button"
              type="button"
              :class="{ 'is-active': isSortActive(column) }"
              :aria-label="getSortButtonLabel(column)"
              @click="toggleSort(column)"
            >
              <span>{{ column.label }}</span>
              <span class="table-sort-icon" aria-hidden="true">{{ getSortIndicator(column) }}</span>
            </button>
            <span v-else>{{ column.label }}</span>
          </th>
        </tr>
      </thead>
      <tbody>
        <tr v-if="isLoading && !items.length">
          <td :colspan="visibleColumns.length" class="wp-table-empty">正在讀取許願資料...</td>
        </tr>
        <tr v-else-if="!items.length">
          <td :colspan="visibleColumns.length" class="wp-table-empty">目前沒有許願。</td>
        </tr>
        <template v-else>
          <tr v-for="item in sortedItems" :key="item.id">
            <td v-for="column in visibleColumns" :key="column.key" :class="`col-${column.key}`">
              <button
                v-if="column.key === 'animateTypeName'"
                class="wp-product-button"
                type="button"
                :title="`查看許願 #${item.id} 的詳細資料`"
                @click="openDetail(item)"
              >
                <span class="wp-thumb" aria-hidden="true">
                  <img v-if="item.productImageUrl" :src="item.productImageUrl" alt="" loading="lazy" />
                </span>
                <span class="wp-product-text">
                  <strong>{{ item.animateTypeName || '-' }}</strong>
                  <span v-if="item.activityName">{{ item.activityName }}</span>
                </span>
              </button>
              <span v-else-if="column.key === 'reactionCount'" class="wp-cell-reaction">
                {{ item.reactionCount ?? 0 }}
              </span>
              <span
                v-else-if="column.key === 'groupBuyDecision'"
                class="wp-decision-badge"
                :class="getWishPoolDecisionBadgeClass(item.groupBuyDecision)"
              >
                {{ getWishPoolDecisionLabel(item.groupBuyDecision) }}
              </span>
              <template v-else-if="column.key === 'createdAt'">{{ formatDateTime(item.createdAt) }}</template>
              <!-- 已經是該決定 → 不顯示那顆；更新中只停用 -->
              <div v-else-if="column.key === 'actions'" class="wp-actions">
                <template v-for="decision in decisions" :key="decision.value">
                  <IconActionButton
                    v-if="item.groupBuyDecision !== decision.value"
                    :icon="decision.icon"
                    :label="`將許願 #${item.id} 設為${decision.label}`"
                    :primary="decision.value === WISH_POOL_DECISIONS.OPENED"
                    accent="#2f6f8f"
                    :disabled="updatingId === item.id"
                    @click="$emit('update-decision', item, decision.value)"
                  />
                </template>
              </div>
              <span v-else class="table-text-cell" :title="getColumnCellText(column, item)">
                {{ getColumnCellText(column, item) }}
              </span>
            </td>
          </tr>
        </template>
      </tbody>
    </table>
  </div>

  <WishPoolDetailDrawer
    v-if="detailItem"
    :item="detailItem"
    :format-date-time="formatDateTime"
    :has-previous="hasPrevious"
    :has-next="hasNext"
    :position-label="positionLabel"
    @close="closeDetail"
    @previous="showPrevious"
    @next="showNext"
  >
    <!-- 已經是該決定 → 不顯示那顆；更新中只停用，避免按下後整排按鈕閃一下消失 -->
    <template #actions>
      <template v-for="decision in decisions" :key="decision.value">
        <button
          v-if="detailItem.groupBuyDecision !== decision.value"
          class="drawer-action"
          :class="{ 'drawer-action--primary': decision.value === WISH_POOL_DECISIONS.OPENED }"
          type="button"
          :disabled="updatingId === detailItem.id"
          :aria-busy="updatingId === detailItem.id"
          :title="`設為${decision.label}`"
          :aria-label="`設為${decision.label}`"
          @click="updateDecisionFromDetail(decision.value)"
        >
          <ActionIcon :name="decision.icon" />
        </button>
      </template>
    </template>
  </WishPoolDetailDrawer>
</template>

<style scoped>
/* ── Table wrap: same as ProductTable ── */
.wp-table-wrap {
  position: relative;
  z-index: 1;
  width: 100%;
  overflow-x: auto;
  border: 1px solid #c4d5de;
  border-radius: 14px;
  background: #ffffff;
  box-shadow: inset 0 1px 0 rgb(255 255 255 / 80%);
}

.wp-table {
  width: 100%;
  min-width: 680px;
  border-collapse: separate;
  border-spacing: 0;
  background: #fbfdfe;
}

/* ── Header & cells: mirrors ProductTable structure ── */
.wp-table th,
.wp-table td {
  border-bottom: 1px solid #dce8ef;
  color: #2a4f63;
  font-size: 0.92rem;
  line-height: 1.5;
  padding: 14px 16px;
  text-align: center;
  vertical-align: middle;
  white-space: nowrap;
}

.wp-table th {
  position: sticky;
  top: 0;
  z-index: 1;
  background: linear-gradient(135deg, #eef6fa, #dceaf2);
  color: #2a5d78;
  font-size: 0.84rem;
  font-weight: 900;
}

.wp-table th:nth-child(even) {
  background: linear-gradient(135deg, #dceaf2, #cde0eb);
}

.table-sort-button {
  display: inline-flex;
  width: 100%;
  min-height: 32px;
  align-items: center;
  justify-content: center;
  gap: 6px;
  border: 0;
  background: transparent;
  color: inherit;
  cursor: pointer;
  font: inherit;
  font-weight: inherit;
  padding: 0;
  white-space: nowrap;
}

.table-sort-button:hover,
.table-sort-button.is-active {
  color: #111111;
}

.table-sort-button.is-active {
  font-weight: 900;
}

.table-sort-icon {
  display: inline-grid;
  width: 16px;
  place-items: center;
  font-size: 0.78rem;
  line-height: 1;
}

.table-sort-button.is-active .table-sort-icon {
  color: #111111;
}

.wp-table th:first-child,
.wp-table td:first-child {
  padding-left: 20px;
}

.wp-table th:last-child,
.wp-table td:last-child {
  padding-right: 20px;
}

.wp-table tbody tr:hover td {
  background: #f4fafd;
}

.wp-table tbody tr:last-child td {
  border-bottom: 0;
}

.wp-table-empty {
  padding: 32px 16px;
  color: #5a8a9e;
  font-weight: 700;
  text-align: center;
}

/* ── Cells ── */
/* 許願商品欄吃掉剩餘寬度；整格是開詳細資料的按鈕 */
.wp-table .col-animateTypeName {
  width: 100%;
  text-align: left;
  white-space: normal;
}

.wp-table th.col-animateTypeName .table-sort-button {
  justify-content: flex-start;
}

.wp-product-button {
  display: flex;
  min-width: 220px;
  max-width: 520px;
  align-items: center;
  gap: 12px;
  border: 0;
  border-radius: 10px;
  background: transparent;
  color: inherit;
  cursor: pointer;
  font: inherit;
  padding: 2px;
  text-align: left;
}

.wp-product-button:hover strong,
.wp-product-button:focus-visible strong {
  color: #2f6f8f;
  text-decoration: underline;
  text-underline-offset: 3px;
}

.wp-product-button:focus-visible {
  outline: 2px solid #2f6f8f;
  outline-offset: 2px;
}

.wp-product-text {
  display: grid;
  min-width: 0;
  gap: 2px;
}

.wp-product-text strong {
  color: #13201c;
  font-weight: 850;
  overflow-wrap: anywhere;
}

.wp-product-text span {
  color: #4b6d80;
  font-size: 0.82rem;
  overflow-wrap: anywhere;
}

.wp-cell-reaction {
  color: #1b4d66;
  font-weight: 900;
}

.wp-thumb {
  display: block;
  width: 56px;
  height: 56px;
  flex: 0 0 auto;
  overflow: hidden;
  border: 1px solid #c4d5de;
  border-radius: 8px;
  background: #e4f0f6;
}

.wp-thumb img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}
/* ── Decision badge: type-badge pattern ── */
.wp-decision-badge {
  display: inline-flex;
  min-width: 54px;
  min-height: 30px;
  align-items: center;
  justify-content: center;
  border-radius: 999px;
  font-size: 0.84rem;
  font-weight: 850;
  padding: 4px 10px;
}

.wish-pool-badge--pending {
  border: 1px solid #b4ceda;
  background: #e4f0f6;
  color: #2a5d78;
}

.wish-pool-badge--opened {
  border: 1px solid #a3cbb8;
  background: #e8f5ee;
  color: #1d6048;
}

.wish-pool-badge--not-opened,
.wish-pool-badge--unknown {
  border: 1px solid #c4cdd4;
  background: #ecf0f3;
  color: #4b5e6b;
}

/* ── Action buttons: IconActionButton（與商品表格的列按鈕同一套） ── */
.wp-actions {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
}

@media (max-width: 560px) {
  .wp-table th,
  .wp-table td {
    padding: 12px 14px;
  }
}
</style>
