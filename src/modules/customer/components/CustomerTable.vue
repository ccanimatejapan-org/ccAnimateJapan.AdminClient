<script setup>
import { computed } from 'vue'
import RowActionsMenu from '@/shared/components/RowActionsMenu.vue'
import { getCustomerDisplayName, getCustomerStatusLabel } from '@/modules/customer/utils/customerFilters'
import { createCustomerTableColumns } from '@/modules/customer/utils/customerTableColumns'
import { useTableSort } from '@/shared/composables/useTableSort'
import { getColumnCellText, getVisibleColumns } from '@/shared/utils/tableColumns'

const props = defineProps({
  items: { type: Array, required: true },
  isLoading: { type: Boolean, default: false },
  mutatingId: { type: [Number, String], default: null },
  formatDateTime: { type: Function, required: true },
  formatCurrency: { type: Function, required: true },
  // 頁面套用「欄位」自選後的欄位定義（useColumnPreferences）；沒給就用預設欄位
  columns: { type: Array, default: null },
})

const emit = defineEmits(['open', 'delete', 'restore'])

const defaultColumns = createCustomerTableColumns()
const visibleColumns = computed(() => getVisibleColumns(props.columns || defaultColumns))
const {
  sortedItems,
  isSortActive,
  toggleSort,
  getSortAriaSort,
  getSortButtonLabel,
  getSortIndicator,
} = useTableSort(computed(() => props.items), defaultColumns, { key: 'lastOrderedAt', direction: 'desc' })

// 「⋯」選單：查看在前；加入黑名單（危險動作）放最後、紅字。黑名單中的顧客改成「解除黑名單」（不是危險動作）。
const getRowMenuItems = (item) => {
  const isMutating = props.mutatingId === item.id
  return [
    { key: 'open', label: '查看顧客' },
    item.isDelete
      ? { key: 'restore', label: '解除黑名單', disabled: isMutating }
      : { key: 'delete', label: '加入黑名單', danger: true, disabled: isMutating },
  ]
}

const handleRowAction = (item, action) => {
  if (action === 'open') emit('open', item.id)
  else if (action === 'delete') emit('delete', item)
  else if (action === 'restore') emit('restore', item)
}
</script>

<template>
  <div class="customer-table-wrap">
    <table class="customer-table">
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
          <td :colspan="visibleColumns.length" class="customer-table-empty">正在讀取顧客資料...</td>
        </tr>
        <tr v-else-if="!items.length">
          <td :colspan="visibleColumns.length" class="customer-table-empty">目前沒有顧客。</td>
        </tr>
        <template v-else>
          <tr v-for="item in sortedItems" :key="item.id">
            <td v-for="column in visibleColumns" :key="column.key" :class="`col-${column.key}`">
              <button
                v-if="column.key === 'name'"
                class="customer-profile"
                type="button"
                :title="`查看${getCustomerDisplayName(item)}的顧客詳情`"
                @click="$emit('open', item.id)"
              >
                <img class="customer-avatar" :src="item.pictureUrl || '/cc-admin-mark.svg'" alt="" />
                <span class="customer-profile__text">
                  <strong>{{ getCustomerDisplayName(item) }}</strong>
                  <span v-if="item.name && item.name !== item.displayName">{{ item.name }}</span>
                </span>
              </button>
              <template v-else-if="column.key === 'email'">{{ item.email || '—' }}</template>
              <template v-else-if="column.key === 'phone'">{{ item.phone || '—' }}</template>
              <span v-else-if="column.key === 'orderCount'" class="customer-cell-number">{{ item.orderCount || 0 }}</span>
              <span v-else-if="column.key === 'totalSpent'" class="customer-cell-money">
                {{ formatCurrency(item.totalSpent) }}
              </span>
              <template v-else-if="column.key === 'lastOrderedAt'">{{ formatDateTime(item.lastOrderedAt) }}</template>
              <span
                v-else-if="column.key === 'status'"
                class="customer-status-badge"
                :class="{ 'is-deleted': item.isDelete }"
              >
                {{ getCustomerStatusLabel(item.isDelete) }}
              </span>
              <RowActionsMenu
                v-else-if="column.key === 'actions'"
                :items="getRowMenuItems(item)"
                :label="`${getCustomerDisplayName(item)} 的操作`"
                accent="#432818"
                @select="handleRowAction(item, $event)"
              />
              <span v-else class="table-text-cell" :title="getColumnCellText(column, item)">
                {{ getColumnCellText(column, item) }}
              </span>
            </td>
          </tr>
        </template>
      </tbody>
    </table>
  </div>
</template>

<style scoped>
.customer-table-wrap {
  position: relative;
  z-index: 1;
  width: 100%;
  overflow-x: auto;
  border: 1px solid #d2b496;
  border-radius: 14px;
  background: #ffffff;
}
.customer-table {
  width: 100%;
  min-width: 680px;
  border-collapse: separate;
  border-spacing: 0;
  background: #faf5ef;
}
.customer-table th,
.customer-table td {
  border-bottom: 1px solid #e4d2bc;
  color: #5a4030;
  font-size: 0.92rem;
  line-height: 1.5;
  padding: 14px 16px;
  text-align: center;
  vertical-align: middle;
  white-space: nowrap;
}
.customer-table th {
  position: sticky;
  top: 0;
  z-index: 1;
  background: linear-gradient(135deg, #f4e9dc, #eadccb);
  color: #3d2618;
  font-size: 0.84rem;
  font-weight: 900;
}
.customer-table th:nth-child(even) {
  background: linear-gradient(135deg, #eadccb, #e2d0bc);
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
.customer-table tbody tr:hover td {
  background: #f4e9dc;
}
.customer-table tbody tr:last-child td {
  border-bottom: 0;
}
.customer-table-empty {
  padding: 32px 16px;
  color: #7a5640;
  font-weight: 700;
}
/* 名稱欄吃掉剩餘寬度；名稱按鈕開顧客詳情 */
.customer-table .col-name {
  width: 100%;
  text-align: left;
  white-space: normal;
}
.customer-table th.col-name .table-sort-button {
  justify-content: flex-start;
}
.customer-profile {
  display: flex;
  min-width: 200px;
  align-items: center;
  gap: 12px;
  border: 0;
  border-radius: 12px;
  background: transparent;
  color: inherit;
  cursor: pointer;
  font: inherit;
  padding: 2px;
  text-align: left;
}
.customer-profile:hover strong,
.customer-profile:focus-visible strong {
  text-decoration: underline;
  text-underline-offset: 3px;
}
.customer-profile:focus-visible {
  outline: 2px solid #432818;
  outline-offset: 2px;
}
.customer-avatar {
  width: 44px;
  height: 44px;
  flex: 0 0 auto;
  border: 1px solid #d2b496;
  border-radius: 12px;
  background: #f4e9dc;
  object-fit: cover;
}
.customer-profile__text {
  display: grid;
  min-width: 0;
  gap: 2px;
  text-align: left;
}
.customer-profile__text strong {
  color: #1f1b14;
  font-weight: 850;
}
.customer-profile__text span {
  color: #7a5640;
  font-size: 0.82rem;
}
.customer-cell-number,
.customer-cell-money {
  color: #1f1b14;
  font-weight: 900;
}
.customer-status-badge {
  display: inline-flex;
  min-width: 54px;
  min-height: 30px;
  align-items: center;
  justify-content: center;
  border: 1px solid #d2b496;
  border-radius: 999px;
  background: #f4e9dc;
  color: #3d2618;
  font-size: 0.84rem;
  font-weight: 850;
  padding: 4px 10px;
}
.customer-status-badge.is-deleted {
  border-color: #e7c5c7;
  background: #fff4f4;
  color: #9d3e46;
}
</style>
