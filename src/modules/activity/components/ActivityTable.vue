<script setup>
import { computed } from 'vue'
import IconActionButton from '@/shared/components/IconActionButton.vue'
import { getColumnCellText, getVisibleColumns } from '@/shared/utils/tableColumns'
import { getActivityStatusBadgeClass, getPreOrderBadgeClass } from '@/modules/activity/utils/activityBadges'

// 每列的動作按鈕順序和活動詳細資料抽屜一致：編輯、商品管理、複製活動、複製表單連結
const props = defineProps({
  activities: {
    type: Array,
    required: true,
  },
  columns: {
    type: Array,
    required: true,
  },
  isLoading: {
    type: Boolean,
    default: false,
  },
  emptyText: {
    type: String,
    default: '目前尚無活動資料。',
  },
  isSortActive: {
    type: Function,
    required: true,
  },
  getSortAriaSort: {
    type: Function,
    required: true,
  },
  getSortButtonLabel: {
    type: Function,
    required: true,
  },
  getSortIndicator: {
    type: Function,
    required: true,
  },
})

// 表格預設只顯示名稱 / 狀態 / 模式 / 期間 / 操作；其餘欄位（地址、運費、開團、類型、動漫、官方出貨、備註）
// 在點名稱後開啟的 ActivityDetailDrawer 顯示（emit 'view'），也可用「欄位」選單打開成文字格。
defineEmits(['sort', 'view', 'edit', 'copy', 'copy-form-link', 'manage-products'])

const visibleColumns = computed(() => getVisibleColumns(props.columns))
</script>

<template>
  <div class="activity-table-wrap">
    <table class="activity-table">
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
              @click="$emit('sort', column)"
            >
              <span>{{ column.label }}</span>
              <span class="table-sort-icon" aria-hidden="true">{{ getSortIndicator(column) }}</span>
            </button>
            <span v-else>{{ column.label }}</span>
          </th>
        </tr>
      </thead>
      <tbody>
        <tr v-if="!activities.length">
          <td :colspan="visibleColumns.length">{{ isLoading ? '正在讀取活動資料...' : emptyText }}</td>
        </tr>
        <template v-else>
          <tr v-for="activity in activities" :key="activity.id">
            <td v-for="column in visibleColumns" :key="column.key" :class="`col-${column.key}`">
              <button
                v-if="column.key === 'name'"
                class="activity-name-button"
                type="button"
                :title="`查看${activity.name || '活動'}的詳細資料`"
                @click="$emit('view', activity)"
              >
                <img
                  v-if="activity.image"
                  class="activity-thumb"
                  :src="activity.image"
                  alt=""
                  loading="lazy"
                />
                <span v-else class="activity-thumb activity-thumb--empty" aria-hidden="true" />
                <span class="activity-name">{{ activity.name || '-' }}</span>
              </button>

              <span
                v-else-if="column.key === 'status'"
                class="type-badge status-badge"
                :class="getActivityStatusBadgeClass(activity.status)"
              >
                {{ activity.statusText }}
              </span>

              <span
                v-else-if="column.key === 'preOrder'"
                class="type-badge preorder-badge"
                :class="getPreOrderBadgeClass(activity)"
              >
                {{ activity.preOrderText }}
              </span>

              <div v-else-if="column.key === 'activityPeriod'" class="date-stack">
                <span>{{ activity.activityStartDate || '-' }}</span>
                <span>~ {{ activity.activityEndDate || '-' }}</span>
              </div>

              <div v-else-if="column.key === 'actions'" class="table-actions">
                <IconActionButton
                  icon="edit"
                  primary
                  accent="#b84d55"
                  :label="`編輯活動：${activity.name || '活動'}`"
                  @click="$emit('edit', activity)"
                />
                <!-- 商品管理用商品模組的綠色（#277867），跟活動紅的其他動作區隔 -->
                <IconActionButton
                  icon="products"
                  primary
                  accent="#277867"
                  :label="`商品管理：${activity.name || '活動'}`"
                  @click="$emit('manage-products', activity)"
                />
                <IconActionButton
                  icon="copy"
                  accent="#b84d55"
                  :label="`複製活動：${activity.name || '活動'}`"
                  @click="$emit('copy', activity)"
                />
                <IconActionButton
                  icon="link"
                  accent="#b84d55"
                  :label="`複製前台表單連結：${activity.name || '活動'}`"
                  @click="$emit('copy-form-link', activity)"
                />
              </div>

              <span v-else class="table-text-cell" :title="getColumnCellText(column, activity)">
                {{ getColumnCellText(column, activity) }}
              </span>
            </td>
          </tr>
        </template>
      </tbody>
    </table>
  </div>
</template>

<style scoped lang="scss" src="../styles/activity-badges.scss"></style>

<style scoped>
.activity-table-wrap {
  position: relative;
  z-index: 1;
  width: 100%;
  overflow-x: auto;
  border: 1px solid #eaded2;
  border-radius: 14px;
  background: #ffffff;
  box-shadow: inset 0 1px 0 rgb(255 255 255 / 80%);
}

/* 5 欄：一般筆電寬度不需要左右捲動；更窄時才在表格框內捲動 */
.activity-table {
  width: 100%;
  min-width: 720px;
  border-collapse: separate;
  border-spacing: 0;
  background: #fffdf9;
}

.activity-table th,
.activity-table td {
  border-bottom: 1px solid #f0e7df;
  color: #384942;
  font-size: 0.92rem;
  line-height: 1.5;
  padding: 12px 16px;
  text-align: center;
  vertical-align: middle;
  white-space: nowrap;
}

.activity-table th {
  position: sticky;
  top: 0;
  z-index: 1;
  background: linear-gradient(135deg, #fff4f4, #f6dfe2);
  color: #8f3f47;
  font-size: 0.84rem;
  font-weight: 900;
}

.activity-table th:nth-child(even) {
  background: linear-gradient(135deg, #f6dfe2, #efcfd4);
}

.activity-table th:first-child,
.activity-table td:first-child {
  padding-left: 20px;
}

.activity-table th:last-child,
.activity-table td:last-child {
  padding-right: 20px;
}

.activity-table tbody tr:hover td {
  background: #fffaf4;
}

.activity-table tbody tr:last-child td {
  border-bottom: 0;
}

/* 名稱欄吃掉剩餘寬度，名稱可換行 */
.activity-table .col-name {
  width: 100%;
  text-align: left;
  white-space: normal;
}

.activity-table th.col-name .table-sort-button {
  justify-content: flex-start;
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
  color: #9f6a45;
  font-size: 0.78rem;
  line-height: 1;
}

.table-sort-button.is-active .table-sort-icon {
  color: #111111;
}

.activity-name-button {
  display: flex;
  min-width: 260px;
  max-width: 520px;
  align-items: center;
  gap: 14px;
  border: 0;
  border-radius: 10px;
  background: transparent;
  color: inherit;
  cursor: pointer;
  font: inherit;
  padding: 2px;
  text-align: left;
}

.activity-name-button:hover .activity-name,
.activity-name-button:focus-visible .activity-name {
  color: #b84d55;
  text-decoration: underline;
  text-underline-offset: 3px;
}

.activity-name-button:focus-visible {
  outline: 2px solid #b84d55;
  outline-offset: 2px;
}

.activity-thumb {
  display: block;
  width: 72px;
  height: 48px;
  flex: 0 0 auto;
  border: 1px solid #eaded2;
  border-radius: 8px;
  background: #e8eee9;
  object-fit: cover;
}

.activity-name {
  color: #13201c;
  font-weight: 850;
  overflow-wrap: anywhere;
}

.date-stack {
  display: grid;
  justify-items: center;
  gap: 2px;
  color: #25352f;
  font-weight: 750;
  text-align: center;
}

.date-stack span + span {
  color: #59665f;
  font-weight: 650;
}

.table-actions {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
}

@media (max-width: 560px) {
  .activity-table th,
  .activity-table td {
    padding: 10px 12px;
  }
}
</style>
