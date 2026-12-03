<script setup>
import { computed } from 'vue'
import IconActionButton from '@/shared/components/IconActionButton.vue'
import MessageBlock from '@/shared/components/MessageBlock.vue'
import { getColumnCellText, getVisibleColumns } from '@/shared/utils/tableColumns'

const getProductImages = (product) =>
  Array.isArray(product.images)
    ? product.images.filter((image) => image?.productImageUrl)
    : []

const getPrimaryProductImage = (product) => getProductImages(product)[0]?.productImageUrl || ''

// 活動商品頁與庫存管理共用。儲存格依欄位 key 輸出，欄位順序 / 是否顯示由 productTableColumns.js 決定
// （使用者用「欄位」選單打開的欄位沒有專屬樣式，走最後的 getColumnCellText 文字格）；
// 其餘商品資料在點名稱開啟的 ProductDetailDrawer 顯示（emit 'view'）。
const props = defineProps({
  products: {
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
  loadingText: {
    type: String,
    default: '正在載入商品...',
  },
  emptyText: {
    type: String,
    default: '目前沒有商品。',
  },
  formatCurrency: {
    type: Function,
    required: true,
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
  showStockActions: {
    type: Boolean,
    default: false,
  },
})

defineEmits(['sort', 'view', 'edit', 'copy', 'stock-in', 'stock-out', 'stock-history'])

const visibleColumns = computed(() => getVisibleColumns(props.columns))
const tableColspan = computed(() => Math.max(visibleColumns.value.length, 1))
</script>

<template>
  <div class="product-table-wrap">
    <table class="product-table">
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
        <tr v-if="isLoading">
          <MessageBlock as="td" :colspan="tableColspan" tone="empty">{{ loadingText }}</MessageBlock>
        </tr>
        <tr v-else-if="!products.length">
          <MessageBlock as="td" :colspan="tableColspan" tone="empty">{{ emptyText }}</MessageBlock>
        </tr>
        <template v-else>
          <tr v-for="product in products" :key="product.id">
            <td v-for="column in visibleColumns" :key="column.key" :class="`col-${column.key}`">
              <button
                v-if="column.key === 'name'"
                class="product-name-button"
                type="button"
                :title="`查看${product.name || '商品'}的詳細資料`"
                @click="$emit('view', product)"
              >
                <span class="product-thumb" aria-hidden="true">
                  <img
                    v-if="getPrimaryProductImage(product)"
                    :src="getPrimaryProductImage(product)"
                    alt=""
                    loading="lazy"
                  />
                </span>
                <span class="product-name">{{ product.name || '-' }}</span>
                <span
                  v-if="getProductImages(product).length > 1"
                  class="product-image-count"
                  :aria-label="`共 ${getProductImages(product).length} 張圖片`"
                >
                  +{{ getProductImages(product).length - 1 }}
                </span>
              </button>

              <span v-else-if="column.key === 'price'" class="money-cell">
                {{ formatCurrency(product.price, 'NT$') }}
              </span>

              <template v-else-if="column.key === 'amount'">{{ product.amount.toLocaleString() }}</template>

              <template v-else-if="column.key === 'orderedAmount'">
                {{ product.orderedAmount.toLocaleString() }}
              </template>

              <span
                v-else-if="column.key === 'stockStatus'"
                class="type-badge product-stock-badge"
                :class="{ 'is-out': product.isOutStock }"
              >
                {{ product.isOutStock ? '缺貨' : '尚有庫存' }}
              </span>

              <template v-else-if="column.key === 'actions'">
                <div v-if="showStockActions" class="table-actions">
                  <IconActionButton
                    icon="stockIn"
                    primary
                    :label="`進貨：${product.name || '商品'}`"
                    @click="$emit('stock-in', product)"
                  />
                  <IconActionButton
                    icon="stockOut"
                    :label="`出貨：${product.name || '商品'}`"
                    @click="$emit('stock-out', product)"
                  />
                  <IconActionButton
                    icon="history"
                    :label="`異動明細：${product.name || '商品'}`"
                    @click="$emit('stock-history', product)"
                  />
                </div>
                <div v-else class="table-actions">
                  <IconActionButton
                    icon="edit"
                    primary
                    :label="`編輯：${product.name || '商品'}`"
                    @click="$emit('edit', product)"
                  />
                  <IconActionButton
                    icon="copy"
                    :label="`複製：${product.name || '商品'}`"
                    @click="$emit('copy', product)"
                  />
                </div>
              </template>

              <span v-else class="table-text-cell" :title="getColumnCellText(column, product)">
                {{ getColumnCellText(column, product) }}
              </span>
            </td>
          </tr>
        </template>
      </tbody>
    </table>
  </div>
</template>

<style scoped>
.product-table-wrap {
  position: relative;
  z-index: 1;
  width: 100%;
  overflow-x: auto;
  border: 1px solid #eaded2;
  border-radius: 14px;
  background: #ffffff;
  box-shadow: inset 0 1px 0 rgb(255 255 255 / 80%);
}

/* 5～6 欄：一般筆電寬度不需要左右捲動；更窄時才在表格框內捲動 */
.product-table {
  width: 100%;
  min-width: 680px;
  border-collapse: separate;
  border-spacing: 0;
  background: #fffdf9;
}

.product-table th,
.product-table td {
  border-bottom: 1px solid #f0e7df;
  color: #384942;
  font-size: 0.92rem;
  line-height: 1.5;
  padding: 12px 16px;
  text-align: center;
  vertical-align: middle;
  white-space: nowrap;
}

.product-table th {
  position: sticky;
  top: 0;
  z-index: 1;
  background: linear-gradient(135deg, #f0faf4, #dceee4);
  color: #1f6154;
  font-size: 0.84rem;
  font-weight: 900;
}

.product-table th:nth-child(even) {
  background: linear-gradient(135deg, #dceee4, #cce4d8);
}

.product-table th:first-child,
.product-table td:first-child {
  padding-left: 20px;
}

.product-table th:last-child,
.product-table td:last-child {
  padding-right: 20px;
}

.product-table tbody tr:hover td {
  background: #fffaf4;
}

.product-table tbody tr:last-child td {
  border-bottom: 0;
}

/* 名稱欄吃掉剩餘寬度，名稱可換行 */
.product-table .col-name {
  width: 100%;
  text-align: left;
  white-space: normal;
}

.product-table th.col-name .table-sort-button {
  justify-content: flex-start;
}

.product-table td.col-amount,
.product-table td.col-orderedAmount,
.product-table td.col-price {
  font-variant-numeric: tabular-nums;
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

.product-name-button {
  display: flex;
  min-width: 240px;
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

.product-name-button:hover .product-name,
.product-name-button:focus-visible .product-name {
  color: #277867;
  text-decoration: underline;
  text-underline-offset: 3px;
}

.product-name-button:focus-visible {
  outline: 2px solid #277867;
  outline-offset: 2px;
}

.product-thumb {
  display: block;
  width: 56px;
  height: 56px;
  flex: 0 0 auto;
  overflow: hidden;
  border: 1px solid #eaded2;
  border-radius: 8px;
  background: #e8eee9;
}

.product-thumb img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.product-name {
  color: #13201c;
  font-weight: 850;
  overflow-wrap: anywhere;
}

.product-image-count {
  display: inline-flex;
  min-width: 30px;
  min-height: 22px;
  flex: 0 0 auto;
  align-items: center;
  justify-content: center;
  border: 1px solid #d9e5de;
  border-radius: 999px;
  background: #f2faf5;
  color: #1f6154;
  font-size: 0.76rem;
  font-weight: 900;
}

.money-cell {
  color: #13201c;
  font-weight: 900;
}

.type-badge {
  display: inline-flex;
  min-width: 54px;
  min-height: 30px;
  align-items: center;
  justify-content: center;
  border: 1px solid #bfd8cb;
  border-radius: 999px;
  background: #f0faf4;
  color: #22614c;
  font-size: 0.84rem;
  font-weight: 850;
  padding: 4px 10px;
}

.product-stock-badge.is-out {
  border-color: #f0c3c8;
  background: #fff1f2;
  color: #9d3e46;
}

.table-actions {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
}

@media (max-width: 560px) {
  .product-table th,
  .product-table td {
    padding: 10px 12px;
  }
}
</style>
