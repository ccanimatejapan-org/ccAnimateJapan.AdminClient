<script setup>
import { computed } from 'vue'
import { useTableSort } from '@/shared/composables/useTableSort'
import AppButton from '@/shared/components/AppButton.vue'
import IconButton from '@/shared/components/IconButton.vue'
import IconActionButton from '@/shared/components/IconActionButton.vue'
import MessageBlock from '@/shared/components/MessageBlock.vue'
import { MAX_STOCK_QUANTITY, MAX_UNIT_AMOUNT } from '@/shared/constants/productLimits'
import {
  STOCK_OUT_EDIT_NOTE,
  describeStockTransaction,
  getStockTransactionDeleteNote,
} from '@/modules/inventory/utils/stockTransactionRules'

const props = defineProps({
  product: {
    type: Object,
    required: true,
  },
  transactions: {
    type: Array,
    default: () => [],
  },
  isLoading: {
    type: Boolean,
    default: false,
  },
  errorMessage: {
    type: String,
    default: '',
  },
  formatDateTime: {
    type: Function,
    required: true,
  },
  formatCurrency: {
    type: Function,
    required: true,
  },
  // 刪除：點列上的「刪除」→ 上方出現確認列（不另開視窗）
  pendingDelete: {
    type: Object,
    default: null,
  },
  isDeleting: {
    type: Boolean,
    default: false,
  },
  deleteErrorMessage: {
    type: String,
    default: '',
  },
  // 編輯：點列上的「編輯」→ 該列數字欄變輸入框（進貨：數量 + 單位成本；出貨：只有單位售價）。
  // editForm 是 composable 的 reactive 物件，輸入框直接 v-model 它（與 ProductStockTransactionDialog 的 form 相同做法）。
  editingTransaction: {
    type: Object,
    default: null,
  },
  editForm: {
    type: Object,
    required: true,
  },
  isSavingEdit: {
    type: Boolean,
    default: false,
  },
  editErrorMessage: {
    type: String,
    default: '',
  },
})

const emit = defineEmits([
  'close',
  'request-delete',
  'cancel-delete',
  'confirm-delete',
  'start-edit',
  'cancel-edit',
  'save-edit',
])

const isBusy = computed(() => props.isDeleting || props.isSavingEdit)
const isEditing = (transaction) => props.editingTransaction?.id === transaction.id

// Enter 儲存、Escape 只取消編輯（不要連帶關掉整個視窗）
const onEditKeydown = (event) => {
  if (event.key === 'Enter') {
    event.preventDefault()
    emit('save-edit')
  } else if (event.key === 'Escape') {
    event.stopPropagation()
    emit('cancel-edit')
  }
}

const columns = [
  { key: 'createdAt', label: '時間', sortable: true, getValue: (row) => new Date(row.createdAt || 0) },
  { key: 'type', label: '類型', sortable: true, getValue: (row) => (row.inOrOut ? '進貨' : '出貨') },
  { key: 'amount', label: '數量', sortable: true, getValue: (row) => Number(row.amount || 0) },
  { key: 'unitCost', label: '單位成本', sortable: true, getValue: (row) => Number(row.unitCost || 0) },
  { key: 'unitPrice', label: '單位售價', sortable: true, getValue: (row) => Number(row.unitPrice || 0) },
  { key: 'admin', label: '管理員', sortable: true, getValue: (row) => Number(row.createAdminId || 0) },
]
const {
  sortedItems,
  isSortActive,
  toggleSort,
  getSortAriaSort,
  getSortButtonLabel,
  getSortIndicator,
} = useTableSort(computed(() => props.transactions), columns, { key: 'createdAt', direction: 'desc' })

</script>

<template>
  <div class="modal-backdrop">
    <section class="history-dialog" aria-label="庫存異動明細">
      <div class="dialog-heading">
        <div>
          <h2>庫存異動明細</h2>
          <p>{{ product.name || `#${product.id}` }}</p>
        </div>
        <IconButton variant="soft-close" aria-label="關閉" @click="$emit('close')" />
      </div>

      <MessageBlock v-if="errorMessage" tone="error">{{ errorMessage }}</MessageBlock>
      <MessageBlock v-else-if="isLoading && !transactions.length" tone="empty">載入異動資料中...</MessageBlock>
      <MessageBlock v-else-if="!transactions.length" tone="empty">目前沒有進出貨資料。</MessageBlock>

      <div v-if="pendingDelete" class="delete-confirm" role="alert">
        <div class="delete-confirm__text">
          <strong>
            刪除 {{ formatDateTime(pendingDelete.createdAt) }} 的{{ describeStockTransaction(pendingDelete) }}？
          </strong>
          <span>{{ getStockTransactionDeleteNote(pendingDelete) }}</span>
          <span v-if="deleteErrorMessage" class="delete-confirm__error">{{ deleteErrorMessage }}</span>
        </div>
        <div class="delete-confirm__actions">
          <AppButton pill :disabled="isDeleting" @click="$emit('cancel-delete')">取消</AppButton>
          <AppButton
            pill
            variant="primary"
            class="delete-confirm__submit"
            :disabled="isDeleting"
            @click="$emit('confirm-delete')"
          >
            {{ isDeleting ? '刪除中…' : '確定刪除' }}
          </AppButton>
        </div>
      </div>

      <div v-if="editingTransaction" class="edit-notice" role="status">
        <strong>
          編輯 {{ formatDateTime(editingTransaction.createdAt) }} 的{{ describeStockTransaction(editingTransaction) }}
        </strong>
        <span>{{ editingTransaction.inOrOut ? '可修改數量與單位成本，按 Enter 儲存、Esc 取消。' : STOCK_OUT_EDIT_NOTE }}</span>
        <span v-if="editErrorMessage" class="edit-notice__error">{{ editErrorMessage }}</span>
      </div>

      <div v-if="!errorMessage && transactions.length" class="history-table-wrap">
        <table class="history-table">
          <thead>
<tr>
              <th
                v-for="column in columns"
                :key="column.key"
                :class="column.align"
                :aria-sort="getSortAriaSort(column)"
              >
                <button
                  class="table-sort-button"
                  type="button"
                  :class="{ 'is-active': isSortActive(column), 'is-num': column.align === 'num' }"
                  :aria-label="getSortButtonLabel(column)"
                  @click="toggleSort(column)"
                >
                  <span>{{ column.label }}</span>
                  <span class="table-sort-icon" aria-hidden="true">{{ getSortIndicator(column) }}</span>
                </button>
              </th>
              <th><span class="visually-hidden">操作</span></th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="transaction in sortedItems"
              :key="transaction.id"
              :class="{
                'is-pending-delete': pendingDelete?.id === transaction.id,
                'is-editing': isEditing(transaction),
              }"
            >
              <td>{{ formatDateTime(transaction.createdAt) }}</td>
              <td>
                <span class="type-badge" :class="{ 'is-out': !transaction.inOrOut }">
                  {{ transaction.inOrOut ? '進貨' : '出貨' }}
                </span>
              </td>
              <template v-if="isEditing(transaction)">
                <td>
                  <input
                    v-if="transaction.inOrOut"
                    v-model.number="editForm.amount"
                    class="edit-input"
                    type="number"
                    min="1"
                    :max="MAX_STOCK_QUANTITY"
                    step="1"
                    aria-label="數量"
                    :disabled="isSavingEdit"
                    @keydown="onEditKeydown"
                  />
                  <template v-else>{{ Number(transaction.amount || 0).toLocaleString() }}</template>
                </td>
                <td>
                  <input
                    v-if="transaction.inOrOut"
                    v-model.number="editForm.unitValue"
                    class="edit-input"
                    type="number"
                    min="0"
                    :max="MAX_UNIT_AMOUNT"
                    step="1"
                    aria-label="單位成本"
                    :disabled="isSavingEdit"
                    @keydown="onEditKeydown"
                  />
                  <template v-else>-</template>
                </td>
                <td>
                  <input
                    v-if="!transaction.inOrOut"
                    v-model.number="editForm.unitValue"
                    class="edit-input"
                    type="number"
                    min="0"
                    :max="MAX_UNIT_AMOUNT"
                    step="1"
                    aria-label="單位售價"
                    :disabled="isSavingEdit"
                    @keydown="onEditKeydown"
                  />
                  <template v-else>-</template>
                </td>
              </template>
              <template v-else>
                <td>{{ Number(transaction.amount || 0).toLocaleString() }}</td>
                <td>{{ transaction.unitCost == null ? '-' : formatCurrency(transaction.unitCost) }}</td>
                <td>{{ transaction.unitPrice == null ? '-' : formatCurrency(transaction.unitPrice) }}</td>
              </template>
              <td>#{{ transaction.createAdminId }}</td>
              <td>
                <div class="row-actions">
                  <template v-if="isEditing(transaction)">
                    <IconActionButton
                      icon="check"
                      primary
                      accent="#277867"
                      :label="isSavingEdit ? '儲存中…' : '儲存'"
                      :disabled="isSavingEdit"
                      @click="$emit('save-edit')"
                    />
                    <IconActionButton
                      icon="close"
                      label="取消編輯"
                      :disabled="isSavingEdit"
                      @click="$emit('cancel-edit')"
                    />
                  </template>
                  <template v-else>
                    <IconActionButton
                      icon="edit"
                      accent="#277867"
                      :label="`編輯 ${formatDateTime(transaction.createdAt)} 的${describeStockTransaction(transaction)}`"
                      :disabled="isBusy"
                      @click="$emit('start-edit', transaction)"
                    />
                    <IconActionButton
                      icon="trash"
                      accent="#b84d55"
                      :label="`刪除 ${formatDateTime(transaction.createdAt)} 的${describeStockTransaction(transaction)}`"
                      :disabled="isBusy"
                      @click="$emit('request-delete', transaction)"
                    />
                  </template>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <div class="dialog-actions">
        <AppButton pill @click="$emit('close')">關閉</AppButton>
      </div>
    </section>
  </div>
</template>

<style scoped>
.modal-backdrop {
  position: fixed;
  inset: 0;
  z-index: 20;
  display: grid;
  place-items: center;
  background: rgb(19 32 28 / 46%);
  padding: 24px;
}

.history-dialog {
  display: grid;
  width: min(100%, 880px);
  max-height: calc(100vh - 48px);
  gap: 20px;
  overflow: hidden;
  border: 1px solid #d8e6de;
  border-radius: 18px;
  background: #ffffff;
  box-shadow: 0 26px 76px rgb(39 120 103 / 18%);
  padding: 26px;
}

.dialog-heading {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 14px;
  border-bottom: 1px solid #e3eee8;
  padding-bottom: 16px;
}

.dialog-heading h2 {
  margin: 0;
  color: #13201c;
  font-size: 1.4rem;
}

.dialog-heading p {
  margin: 6px 0 0;
  color: #5e786f;
  font-weight: 700;
}

.history-table-wrap {
  overflow: auto;
  border: 1px solid #d8e6de;
  border-radius: 12px;
}

.history-table {
  width: 100%;
  border-collapse: collapse;
}

.history-table th,
.history-table td {
  border-bottom: 1px solid #e3eee8;
  color: #384942;
  font-size: 0.9rem;
  padding: 12px;
  text-align: center;
  white-space: nowrap;
}

.history-table th {
  position: sticky;
  top: 0;
  z-index: 1;
  background: linear-gradient(135deg, #f0faf4, #dceee4);
  color: #1f6154;
  font-size: 0.84rem;
  font-weight: 900;
}

.history-table th:nth-child(even) {
  background: linear-gradient(135deg, #dceee4, #cce4d8);
}

.type-badge {
  display: inline-flex;
  border: 1px solid #bfd8cb;
  border-radius: 999px;
  background: #f0faf4;
  color: #22614c;
  font-weight: 800;
  padding: 3px 10px;
}

.type-badge.is-out {
  border-color: #f3c98b;
  background: #fff7ee;
  color: #9a5b12;
}

.dialog-actions {
  display: flex;
  justify-content: flex-end;
}

.delete-confirm {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px 16px;
  border: 1px solid #efc4c8;
  border-radius: 12px;
  background: #fdf3f4;
  padding: 12px 16px;
}

.delete-confirm__text {
  display: grid;
  min-width: 0;
  gap: 2px;
  color: #6b2a30;
  font-size: 0.9rem;
}

.delete-confirm__text strong {
  font-weight: 700;
}

.delete-confirm__error {
  color: #b23b2a;
  font-weight: 700;
}

.delete-confirm__actions {
  display: flex;
  gap: 8px;
}

/* 刪除用紅色（庫存頁 inventory.scss 把主要按鈕改成綠色，這裡選擇器要比它具體） */
.delete-confirm .delete-confirm__submit {
  background: #b84d55;
}

.delete-confirm .delete-confirm__submit:hover:not(:disabled) {
  background: #9d3e46;
}

.history-table tr.is-pending-delete td {
  background: #fdf3f4;
}

.history-table tr.is-editing td {
  background: #f0faf4;
}

.row-actions {
  display: inline-flex;
  gap: 6px;
}

.edit-input {
  width: 110px;
  border: 1px solid #bfd8cb;
  border-radius: 8px;
  background: #ffffff;
  color: #13201c;
  font: inherit;
  padding: 6px 8px;
  text-align: right;
}

.edit-input:focus-visible {
  outline: 2px solid #277867;
  outline-offset: 1px;
}

.edit-notice {
  display: grid;
  gap: 2px;
  border: 1px solid #bfd8cb;
  border-radius: 12px;
  background: #f0faf4;
  color: #22614c;
  font-size: 0.9rem;
  padding: 12px 16px;
}

.edit-notice strong {
  font-weight: 700;
}

.edit-notice__error {
  color: #b23b2a;
  font-weight: 700;
}

.visually-hidden {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0 0 0 0);
  white-space: nowrap;
}

.table-sort-button {
  display: inline-flex;
  width: 100%;
  min-height: 28px;
  align-items: center;
  justify-content: flex-start;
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
.table-sort-button.is-num {
  justify-content: flex-end;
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

</style>
