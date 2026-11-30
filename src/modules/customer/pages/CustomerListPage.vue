<script setup>
import { onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ROUTE_NAMES } from '@/shared/constants/routes'
import CustomSelect from '@/shared/components/CustomSelect.vue'
import MessageBlock from '@/shared/components/MessageBlock.vue'
import AppButton from '@/shared/components/AppButton.vue'
import ActionIcon from '@/shared/components/ActionIcon.vue'
import { NAV_ICON_PATHS } from '@/shared/constants/navigation'
import CustomerTable from '@/modules/customer/components/CustomerTable.vue'
import CustomerDetailDialog from '@/modules/customer/components/CustomerDetailDialog.vue'
import CustomerStatusConfirmDialog from '@/modules/customer/components/CustomerStatusConfirmDialog.vue'
import ColumnPicker from '@/shared/components/ColumnPicker.vue'
import { useCustomers } from '@/modules/customer/composables/useCustomers'
import { createCustomerTableColumns } from '@/modules/customer/utils/customerTableColumns'
import { useColumnPreferences } from '@/shared/composables/useColumnPreferences'
import { useConfirmDialog } from '@/shared/composables/useConfirmDialog'
import { useDialogScrollLock } from '@/shared/composables/useDialogScrollLock'
import { formatCurrency, formatDateTime } from '@/shared/utils/format'
import { getCustomerTabCount } from '@/modules/customer/utils/customerFilters'

const router = useRouter()
const route = useRoute()
const errorMessage = ref('')
const statusMessage = ref('')

const {
  isConfirmDialogOpen,
  pendingConfirmTarget,
  requestConfirm,
  resolveConfirm,
} = useConfirmDialog()

const {
  items,
  counts,
  page: currentPage,
  pageSize,
  totalPages,
  keywordInput,
  isLoading,
  mutatingId,
  openSelectKey,
  activeTabKey,
  selectedCustomer,
  paginationSummary,
  pageSizeOptions,
  tabs,
  loadCustomers,
  search,
  selectTab,
  selectPageSize,
  goToPage,
  openCustomer,
  closeCustomer,
  setDeleted,
} = useCustomers({ errorMessage, statusMessage })

useDialogScrollLock(() => Boolean(selectedCustomer.value || isConfirmDialogOpen.value))

// 「欄位」選單自選的顯示欄位（記在瀏覽器）；排序在 CustomerTable 內用預設欄位定義
const {
  columns: displayedCustomerColumns,
  columnOptions: customerColumnOptions,
  hasCustomColumns: hasCustomCustomerColumns,
  setColumnVisible: setCustomerColumnVisible,
  resetColumns: resetCustomerColumns,
} = useColumnPreferences('cc-admin:columns:customers', createCustomerTableColumns())

const requestStatusChange = async (customer, isDelete) => {
  const confirmed = await requestConfirm({ customer, isDelete })
  if (!confirmed) return
  await setDeleted(customer, isDelete)
}

const openOrder = (order) => {
  closeCustomer()
  router.push({
    name: ROUTE_NAMES.ORDERS,
    query: {
      activityId: order.activityId || undefined,
      orderId: order.id,
    },
  })
}

onMounted(async () => {
  await loadCustomers()
  openCustomerFromRoute()
})

// 從全域搜尋（Ctrl K）點顧客進來時帶 ?customerId=，直接打開該顧客的詳情
const openCustomerFromRoute = () => {
  const customerId = Number(route.query.customerId)
  if (Number.isInteger(customerId) && customerId > 0) openCustomer(customerId)
}

watch(() => route.query.customerId, openCustomerFromRoute)
</script>

<template>
  <div class="customer-management-page">
    <div class="customer-hero">
      <div class="customer-hero__title">
        <span class="customer-hero__icon" aria-hidden="true">
          <svg viewBox="0 0 24 24">
            <path v-for="d in NAV_ICON_PATHS.users" :key="d" :d="d" />
          </svg>
        </span>
        <div>
          <h1>顧客管理</h1>
        </div>
      </div>
    </div>

    <MessageBlock v-if="errorMessage" tone="error">{{ errorMessage }}</MessageBlock>
    <MessageBlock v-if="statusMessage" tone="success" module="customers">{{ statusMessage }}</MessageBlock>

    <section class="customer-panel">
      <div class="customer-panel-heading">
        <div class="customer-panel-heading__left">
          <h2>顧客列表</h2>
          <span class="total-pill">{{ counts.all || 0 }} 筆</span>
        </div>
        <ColumnPicker
          :options="customerColumnOptions"
          :has-custom="hasCustomCustomerColumns"
          accent="#432818"
          label="顧客列表顯示欄位"
          @toggle="setCustomerColumnVisible"
          @reset="resetCustomerColumns"
        />
      </div>

      <form class="customer-filter-panel" @submit.prevent="search">
        <div class="customer-filter-bar">
          <label>
            <span>搜尋姓名、Email、電話或 LINE</span>
            <input v-model="keywordInput" type="search" maxlength="200" placeholder="顯示名稱、姓名、Email、電話" />
          </label>
          <button class="customer-search-button" type="submit" aria-label="查詢" title="查詢">
            <ActionIcon name="search" />
          </button>
        </div>
      </form>

      <div class="customer-tabs" role="tablist" aria-label="顧客狀態">
        <button
          v-for="tab in tabs"
          :key="tab.key"
          class="customer-tab"
          :class="{ 'customer-tab--active': tab.key === activeTabKey }"
          type="button"
          role="tab"
          :aria-selected="tab.key === activeTabKey"
          @click="selectTab(tab.key)"
        >
          <span>{{ tab.label }}</span>
          <span class="customer-tab__count">{{ getCustomerTabCount(counts, tab.countKey) }}</span>
        </button>
      </div>

      <CustomerTable
        :items="items"
        :columns="displayedCustomerColumns"
        :is-loading="isLoading"
        :mutating-id="mutatingId"
        :format-date-time="formatDateTime"
        :format-currency="formatCurrency"
        @open="openCustomer"
        @delete="requestStatusChange($event, true)"
        @restore="requestStatusChange($event, false)"
      />

      <div class="customer-pager">
        <span class="customer-pager__summary">{{ paginationSummary }}</span>
        <div class="customer-pager__actions">
          <div class="customer-page-size">
            <span>每頁</span>
            <CustomSelect
              :label="String(pageSize)"
              :open="openSelectKey === 'pageSize'"
              tone="customers"
              @toggle="openSelectKey = openSelectKey === 'pageSize' ? '' : 'pageSize'"
            >
              <button
                v-for="size in pageSizeOptions"
                :key="size"
                class="custom-select-option"
                type="button"
                @click="selectPageSize(size)"
              >
                {{ size }}
              </button>
            </CustomSelect>
          </div>
          <AppButton
            pill
            icon="chevronLeft"
            label="上一頁"
            :class="{ 'is-unavailable': currentPage <= 1 }"
            :disabled="currentPage <= 1 || isLoading"
            @click="goToPage(currentPage - 1)"
          />
          <span class="customer-page-indicator">{{ currentPage }} / {{ Math.max(1, totalPages) }}</span>
          <AppButton
            pill
            icon="chevronRight"
            label="下一頁"
            :class="{ 'is-unavailable': currentPage >= totalPages }"
            :disabled="currentPage >= totalPages || isLoading"
            @click="goToPage(currentPage + 1)"
          />
        </div>
      </div>
    </section>

    <CustomerDetailDialog
      v-if="selectedCustomer"
      :detail="selectedCustomer"
      :format-date-time="formatDateTime"
      :format-currency="formatCurrency"
      @close="closeCustomer"
      @open-order="openOrder"
    />

    <CustomerStatusConfirmDialog
      v-if="isConfirmDialogOpen"
      :customer="pendingConfirmTarget?.customer"
      :is-delete="Boolean(pendingConfirmTarget?.isDelete)"
      :is-saving="Boolean(mutatingId)"
      @close="resolveConfirm(false)"
      @confirm="resolveConfirm(true)"
    />
  </div>
</template>

<style scoped lang="scss" src="../styles/customer-list.scss"></style>
