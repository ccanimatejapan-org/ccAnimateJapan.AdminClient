<script setup>
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import ActivityDeleteConfirmDialog from '@/modules/activity/components/ActivityDeleteConfirmDialog.vue'
import ActivityDetailDrawer from '@/modules/activity/components/ActivityDetailDrawer.vue'
import ActivityFormDialog from '@/modules/activity/components/ActivityFormDialog.vue'
import ActivityTable from '@/modules/activity/components/ActivityTable.vue'
import ActivityTrashDialog from '@/modules/activity/components/ActivityTrashDialog.vue'
import CustomSelect from '@/shared/components/CustomSelect.vue'
import DateRangePicker from '@/modules/activity/components/DateRangePicker.vue'
import CountBadge from '@/shared/components/CountBadge.vue'
import PageShell from '@/shared/components/PageShell.vue'
import PanelCard from '@/shared/components/PanelCard.vue'
import AppButton from '@/shared/components/AppButton.vue'
import MessageBlock from '@/shared/components/MessageBlock.vue'
import ColumnPicker from '@/shared/components/ColumnPicker.vue'
import { useColumnPreferences } from '@/shared/composables/useColumnPreferences'
import { useActivityCrud } from '@/modules/activity/composables/useActivityCrud'
import { useActivityForm } from '@/modules/activity/composables/useActivityForm'
import { useActivityFilters } from '@/modules/activity/composables/useActivityFilters'
import { createActivityTableColumns } from '@/modules/activity/utils/activityTableColumns'
import { buildActivityFormUrl } from '@/modules/activity/utils/activityFormUrl'
import { activityStatusOptions } from '@/modules/activity/utils/activityMapper'
import {
  getActivityListTabs,
  filterActivitiesByActivityListTab,
  findActivityListTabKey,
  DEFAULT_ACTIVITY_LIST_TAB_KEY,
} from '@/modules/activity/utils/activityListTabs'
import { useConfirmDialog } from '@/shared/composables/useConfirmDialog'
import { useDetailDrawer } from '@/shared/composables/useDetailDrawer'
import { useDialogScrollLock } from '@/shared/composables/useDialogScrollLock'
import { useTableSort } from '@/shared/composables/useTableSort'
import { useTablePagination } from '@/shared/composables/useTablePagination'
import { NAV_ICON_PATHS } from '@/shared/constants/navigation'
import { copyTextToClipboard } from '@/shared/utils/clipboard'
import { sanitizeHtml, stripHtml } from '@/shared/utils/html'
import { formatCodeOptionLabel } from '@/shared/utils/systemCodeOptions'

const route = useRoute()
const router = useRouter()
const pageSizeOptions = [30, 50, 100]

const {
  isConfirmDialogOpen: isDeleteConfirmDialogOpen,
  pendingConfirmTarget: pendingDeleteActivity,
  requestConfirm,
  resolveConfirm: resolveDeleteConfirm,
} = useConfirmDialog()

const {
  activities,
  deletedActivities,
  activityTypes,
  animateTypes,
  isLoading,
  isLoadingDeletedActivities,
  isLoadingActivityTypes,
  isLoadingAnimateTypes,
  deletingActivityId,
  restoringActivityId,
  statusMessage,
  errorMessage,
  trashErrorMessage,
  isTrashDialogOpen,
  getActivityTypeName,
  getAnimateTypeName,
  loadActivities,
  loadActivityTypes,
  loadAnimateTypes,
  openTrashDialog,
  closeTrashDialog,
  deleteActivity,
  restoreActivity,
} = useActivityCrud({ requestConfirm })

const {
  searchFilters,
  openFilterSelectKey,
  isFilterSelectOpen,
  toggleFilterSelect,
  toggleFilterType,
  clearFilterType,
  isTypeSelected,
  clearSearchFilters,
  getFilterActivityTypeLabel,
  getFilterAnimateTypeLabel,
  filteredActivities,
  hasFiltersApplied,
  filteredActivitiesCount,
  totalActivitiesLabel,
  isFilterRangeOpen,
  toggleFilterRangePicker,
  closeFilterRangePicker,
  getFilterRangeMonthLabel,
  shiftFilterRangeMonth,
  getFilterRangeCalendarDays,
  isFilterRangeDayStart,
  isFilterRangeDayEnd,
  isFilterRangeDayInRange,
  isFilterRangeDaySelected,
  handleFilterRangeSelect,
  filterActivityRangeLabel,
  filterOfficialShippingRangeLabel,
  filterActivityStartLabel,
  filterActivityEndLabel,
  filterOfficialShippingStartLabel,
  filterOfficialShippingEndLabel,
} = useActivityFilters({
  activities,
  activityTypes,
  animateTypes,
  isLoadingActivityTypes,
  isLoadingAnimateTypes,
})

const {
  form,
  formMode,
  isDialogOpen,
  editingActivityId,
  editingActivity,
  isSaving,
  selectedImageFile,
  activityImagePreview,
  onActivityImageChange,
  calendarWeekdays,
  isRangeOpen,
  toggleRangePicker,
  closeRangePicker,
  getRangeMonthLabel,
  shiftRangeMonth,
  getRangeCalendarDays,
  isRangeDayStart,
  isRangeDayEnd,
  isRangeDayInRange,
  isRangeDaySelected,
  getRangeStartLabel,
  getRangeEndLabel,
  getActivityRangeLabel,
  getOfficialShippingRangeLabel,
  handleFormRangeSelect,
  isSelectOpen,
  toggleCustomSelect,
  selectCustomOption,
  getActivityTypeSelectLabel,
  getAnimateTypeSelectLabel,
  getStatusSelectLabel,
  openCreateDialog,
  openEditDialog,
  openCopyDialog,
  closeDialog,
  saveActivity,
} = useActivityForm({
  activities,
  isLoadingActivityTypes,
  isLoadingAnimateTypes,
  statusMessage,
  errorMessage,
  getActivityTypeName,
  getAnimateTypeName,
})

const activityTableColumns = createActivityTableColumns({
  getActivityTypeName,
  getAnimateTypeName,
  stripHtml,
})

// 「欄位」選單自選的顯示欄位（記在瀏覽器）；排序仍用 activityTableColumns
const {
  columns: displayedActivityColumns,
  columnOptions: activityColumnOptions,
  hasCustomColumns: hasCustomActivityColumns,
  setColumnVisible: setActivityColumnVisible,
  resetColumns: resetActivityColumns,
} = useColumnPreferences('cc-admin:columns:activities', activityTableColumns)

const activeActivityListTabKey = ref(DEFAULT_ACTIVITY_LIST_TAB_KEY)
const activityTabButtons = ref([])
const activityTabs = computed(() =>
  getActivityListTabs({
    filteredActivities: filteredActivities.value,
    totalActivities: activities.value,
    activeTabKey: activeActivityListTabKey.value,
  }),
)

const activeActivityListTab = computed(
  () => activityTabs.value.find((tab) => tab.isActive) || activityTabs.value[0],
)

const currentTabFilteredActivities = computed(() =>
  filterActivitiesByActivityListTab(
    filteredActivities.value,
    activeActivityListTab.value?.key,
  ),
)

const {
  sortedItems: sortedCurrentTabActivities,
  isSortActive: isActivitySortActive,
  toggleSort: toggleActivitySort,
  getSortAriaSort: getActivitySortAriaSort,
  getSortButtonLabel: getActivitySortButtonLabel,
  getSortIndicator: getActivitySortIndicator,
} = useTableSort(currentTabFilteredActivities, activityTableColumns, {
  key: 'activityPeriod',
  direction: 'desc',
})

const {
  page,
  pageSize,
  totalPages,
  paginatedItems: paginatedActivities,
  goToPreviousPage,
  goToNextPage,
} = useTablePagination(sortedCurrentTabActivities, { pageSizeOptions })

// 點活動名稱開右側詳細資料；上一筆 / 下一筆依目前分頁籤的排序結果（跨頁）
const {
  selectedItem: detailActivity,
  isDetailOpen: isActivityDetailOpen,
  hasPrevious: hasPreviousDetailActivity,
  hasNext: hasNextDetailActivity,
  positionLabel: detailActivityPositionLabel,
  openDetail: openActivityDetail,
  closeDetail: closeActivityDetail,
  showPrevious: showPreviousDetailActivity,
  showNext: showNextDetailActivity,
} = useDetailDrawer(sortedCurrentTabActivities)

// 抽屜裡的按鈕：先關抽屜再做事，避免抽屜和表單視窗疊在一起
const runFromActivityDetail = (action) => (activity) => {
  closeActivityDetail()
  action(activity)
}

const paginationSummary = computed(() => {
  if (isLoading.value) return '正在讀取活動資料...'

  if (!sortedCurrentTabActivities.value.length) {
    return activeActivityListTab.value?.emptyText || '目前沒有符合條件的活動'
  }

  const start = (page.value - 1) * pageSize.value + 1
  const end = Math.min(
    start + pageSize.value - 1,
    sortedCurrentTabActivities.value.length,
  )
  return `第 ${start}-${end} 筆，共 ${sortedCurrentTabActivities.value.length} 筆`
})

const selectActivityTab = (tabKey) => {
  const targetTab = activityTabs.value.find((tab) => tab.key === tabKey)

  if (!targetTab || targetTab.isActive) return

  activeActivityListTabKey.value = targetTab.key
  page.value = 1
}

const selectActivityTabByIndex = (index) => {
  const totalTabs = activityTabs.value.length
  if (!totalTabs) return

  const normalizedIndex = (index + totalTabs) % totalTabs
  const targetTab = activityTabs.value[normalizedIndex]

  selectActivityTab(targetTab?.key)

  nextTick(() => {
    activityTabButtons.value[normalizedIndex]?.focus()
  })
}

const handleActivityTabKeydown = (event) => {
  const activeIndex = activityTabs.value.findIndex((tab) => tab.isActive)
  const currentIndex = activeIndex >= 0 ? activeIndex : 0

  if (event.key === 'ArrowRight') {
    event.preventDefault()
    selectActivityTabByIndex(currentIndex + 1)
  } else if (event.key === 'ArrowLeft') {
    event.preventDefault()
    selectActivityTabByIndex(currentIndex - 1)
  } else if (event.key === 'Home') {
    event.preventDefault()
    selectActivityTabByIndex(0)
  } else if (event.key === 'End') {
    event.preventDefault()
    selectActivityTabByIndex(activityTabs.value.length - 1)
  }
}

const selectPageSize = (size) => {
  pageSize.value = Number(size)
  openFilterSelectKey.value = ''
}

const copyActivityFormLink = async (activity) => {
  if (!activity?.id) {
    errorMessage.value = '找不到活動編號，無法複製前台表單連結。'
    return
  }

  errorMessage.value = ''
  statusMessage.value = ''

  try {
    await copyTextToClipboard(buildActivityFormUrl(activity.id))
    statusMessage.value = '已複製前台表單連結。'
  } catch {
    errorMessage.value = '複製前台表單連結失敗，請確認瀏覽器允許剪貼簿權限。'
  }
}

const deleteEditingActivity = async () => {
  if (!editingActivityId.value) return

  const wasDeleted = await deleteActivity(
    editingActivity.value || {
      id: editingActivityId.value,
      name: form.name,
    },
  )

  if (wasDeleted) {
    closeDialog()
  }
}

const openProductManagement = (activity) => {
  router.push({
    name: 'ActivityProducts',
    params: { activityId: activity.id },
  })
}

const editFromActivityDetail = runFromActivityDetail(openEditDialog)
const copyFromActivityDetail = runFromActivityDetail(openCopyDialog)
const copyFormLinkFromActivityDetail = runFromActivityDetail(copyActivityFormLink)
const manageProductsFromActivityDetail = runFromActivityDetail(openProductManagement)

const isAnyDialogOpen = computed(
  () =>
    isDialogOpen.value ||
    isTrashDialogOpen.value ||
    isActivityDetailOpen.value ||
    isDeleteConfirmDialogOpen.value,
)

useDialogScrollLock(isAnyDialogOpen)

// 網址帶 ?activityId=（從商品管理頁的「活動資訊」頁籤進來）：切到該活動所在的分頁籤並打開詳細資料，
// 被搜尋條件篩掉時先清掉條件；處理完把參數從網址拿掉，重新整理或關掉抽屜後不會再跳出來。
const openActivityFromRoute = () => {
  const activityId = Number(route.query.activityId)
  if (!activityId) return

  if (!findActivityListTabKey(filteredActivities.value, activityId)
    && findActivityListTabKey(activities.value, activityId)) {
    clearSearchFilters()
  }

  const tabKey = findActivityListTabKey(filteredActivities.value, activityId)
  if (tabKey) {
    activeActivityListTabKey.value = tabKey
    page.value = 1
    openActivityDetail({ id: activityId })
  } else if (!errorMessage.value) {
    errorMessage.value = `找不到活動 #${activityId}（可能已刪除）。`
  }

  const { activityId: _removed, ...restQuery } = route.query
  router.replace({ query: restQuery })
}

onMounted(async () => {
  loadActivityTypes()
  loadAnimateTypes()
  await loadActivities()
  openActivityFromRoute()
})

watch(
  () => route.query.activityId,
  (activityId) => {
    if (activityId && !isLoading.value) openActivityFromRoute()
  },
)

watch(
  searchFilters,
  () => {
    page.value = 1
  },
  { deep: true },
)
</script>

<template>
  <PageShell class="activity-management-page">
    <MessageBlock v-if="statusMessage" tone="success" module="activity">{{ statusMessage }}</MessageBlock>
    <MessageBlock v-if="errorMessage && !isDialogOpen">{{ errorMessage }}</MessageBlock>

    <PanelCard accent>
      <div class="activity-panel-heading">
        <div class="activity-page-title">
          <div class="activity-title-row">
            <span class="management-title-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24">
                <path v-for="path in NAV_ICON_PATHS.calendar" :key="path" :d="path" />
              </svg>
            </span>
            <h1>活動管理</h1>
          </div>
        </div>

        <!-- 按鈕只放圖示（名稱在滑過提示）；主要動作「新增活動」實心放最右邊 -->
        <div class="activity-panel-actions">
          <CountBadge tone="activity">{{ totalActivitiesLabel }}</CountBadge>
          <AppButton
            pill
            icon="trash"
            label="垃圾桶"
            :disabled="isLoadingDeletedActivities"
            @click="openTrashDialog"
          />
          <AppButton pill elevated variant="primary" icon="plus" label="新增活動" @click="openCreateDialog" />
        </div>
      </div>

      <section class="activity-filter-panel" aria-label="活動搜尋條件">
        <div class="activity-filter-grid">
          <label class="activity-filter-field">
            <span>活動名稱</span>
            <input
              v-model.trim="searchFilters.name"
              type="text"
              placeholder="請輸入活動名稱"
            />
          </label>

          <label class="activity-filter-field">
            <span>地點</span>
            <input
              v-model.trim="searchFilters.address"
              type="text"
              placeholder="請輸入地點"
            />
          </label>

          <div class="activity-filter-field">
            <span>活動類型</span>
            <CustomSelect
              :label="getFilterActivityTypeLabel()"
              :open="isFilterSelectOpen('activityTypeIds')"
              :disabled="isLoadingActivityTypes"
              @toggle="toggleFilterSelect('activityTypeIds', isLoadingActivityTypes)"
            >
              <button class="custom-select-option custom-select-option--action" type="button" @click="clearFilterType('activityTypeIds')">
                清除活動類型
              </button>
              <label
                v-for="activityType in activityTypes"
                :key="activityType.id"
                class="custom-select-option custom-select-checkbox-option"
                :class="{ 'is-selected': isTypeSelected('activityTypeIds', activityType.id) }"
              >
                <input
                  :checked="isTypeSelected('activityTypeIds', activityType.id)"
                  type="checkbox"
                  @change="toggleFilterType('activityTypeIds', activityType.id)"
                />
                <span>{{ formatCodeOptionLabel(activityType) }}</span>
              </label>
            </CustomSelect>
          </div>

          <div class="activity-filter-field">
            <span>動漫</span>
            <CustomSelect
              :label="getFilterAnimateTypeLabel()"
              :open="isFilterSelectOpen('animateTypeIds')"
              :disabled="isLoadingAnimateTypes"
              @toggle="toggleFilterSelect('animateTypeIds', isLoadingAnimateTypes)"
            >
              <button class="custom-select-option custom-select-option--action" type="button" @click="clearFilterType('animateTypeIds')">
                清除動漫
              </button>
              <label
                v-for="animateType in animateTypes"
                :key="animateType.id"
                class="custom-select-option custom-select-checkbox-option"
                :class="{ 'is-selected': isTypeSelected('animateTypeIds', animateType.id) }"
              >
                <input
                  :checked="isTypeSelected('animateTypeIds', animateType.id)"
                  type="checkbox"
                  @change="toggleFilterType('animateTypeIds', animateType.id)"
                />
                <span>{{ formatCodeOptionLabel(animateType) }}</span>
              </label>
            </CustomSelect>
          </div>

          <DateRangePicker
            label="活動時間"
            :open="isFilterRangeOpen('activity')"
            :range-label="filterActivityRangeLabel"
            :month-label="getFilterRangeMonthLabel('activity')"
            :weekdays="calendarWeekdays"
            :days="getFilterRangeCalendarDays('activity')"
            :start-label="filterActivityStartLabel"
            :end-label="filterActivityEndLabel"
            :is-day-start="(date) => isFilterRangeDayStart('activity', date)"
            :is-day-end="(date) => isFilterRangeDayEnd('activity', date)"
            :is-day-in-range="(date) => isFilterRangeDayInRange('activity', date)"
            :is-day-selected="(date) => isFilterRangeDaySelected('activity', date)"
            @toggle="toggleFilterRangePicker('activity')"
            @shift="shiftFilterRangeMonth('activity', $event)"
            @select="handleFilterRangeSelect('activity', $event)"
            @close="closeFilterRangePicker()"
          />

          <DateRangePicker
            label="官方出貨期間"
            :open="isFilterRangeOpen('officialShipping')"
            :range-label="filterOfficialShippingRangeLabel"
            :month-label="getFilterRangeMonthLabel('officialShipping')"
            :weekdays="calendarWeekdays"
            :days="getFilterRangeCalendarDays('officialShipping')"
            :start-label="filterOfficialShippingStartLabel"
            :end-label="filterOfficialShippingEndLabel"
            :is-day-start="(date) => isFilterRangeDayStart('officialShipping', date)"
            :is-day-end="(date) => isFilterRangeDayEnd('officialShipping', date)"
            :is-day-in-range="(date) => isFilterRangeDayInRange('officialShipping', date)"
            :is-day-selected="(date) => isFilterRangeDaySelected('officialShipping', date)"
            @toggle="toggleFilterRangePicker('officialShipping')"
            @shift="shiftFilterRangeMonth('officialShipping', $event)"
            @select="handleFilterRangeSelect('officialShipping', $event)"
            @close="closeFilterRangePicker()"
          />
        </div>

        <div class="activity-filter-actions">
          <div class="activity-filter-summary">
            {{ hasFiltersApplied ? `篩選後 ${filteredActivitiesCount} 筆` : '顯示全部活動' }}
          </div>
          <ColumnPicker
            :options="activityColumnOptions"
            :has-custom="hasCustomActivityColumns"
            accent="#b84d55"
            label="活動列表顯示欄位"
            @toggle="setActivityColumnVisible"
            @reset="resetActivityColumns"
          />
          <AppButton v-if="hasFiltersApplied" pill icon="filterReset" label="清除條件" @click="clearSearchFilters" />
        </div>
      </section>

      <div class="activity-tabs" role="tablist" aria-label="活動狀態">
        <button
          v-for="tab in activityTabs"
          :key="tab.key"
          :id="tab.tabId"
          ref="activityTabButtons"
          class="activity-tab"
          :class="{ 'is-active': tab.isActive }"
          type="button"
          role="tab"
          :aria-selected="tab.isActive"
          :aria-controls="tab.panelId"
          :tabindex="tab.isActive ? 0 : -1"
          @click="selectActivityTab(tab.key)"
          @keydown="handleActivityTabKeydown"
        >
          <span>{{ tab.label }}</span>
          <span class="activity-tab__count">{{ tab.count }} 筆</span>
        </button>
      </div>

      <section
        v-for="tab in activityTabs"
        v-show="tab.isActive"
        :id="tab.panelId"
        :key="tab.key"
        class="activity-tab-panel"
        role="tabpanel"
        :aria-labelledby="tab.tabId"
        :tabindex="tab.isActive ? 0 : -1"
      >
        <template v-if="tab.isActive">
          <ActivityTable
            :activities="paginatedActivities"
            :columns="displayedActivityColumns"
            :is-loading="isLoading"
            :empty-text="tab.emptyText"
            :is-sort-active="isActivitySortActive"
            :get-sort-aria-sort="getActivitySortAriaSort"
            :get-sort-button-label="getActivitySortButtonLabel"
            :get-sort-indicator="getActivitySortIndicator"
            @sort="toggleActivitySort"
            @view="openActivityDetail"
            @edit="openEditDialog"
            @copy="openCopyDialog"
            @copy-form-link="copyActivityFormLink"
            @manage-products="openProductManagement"
          />

          <div class="activity-pagination" aria-label="活動分頁">
            <div class="activity-pagination-summary">{{ paginationSummary }}</div>

            <div class="activity-pagination-actions">
              <div class="activity-page-size">
                <span>每頁</span>
                <CustomSelect
                  :label="String(pageSize)"
                  :open="isFilterSelectOpen('pageSize')"
                  @toggle="toggleFilterSelect('pageSize')"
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
                :class="{ 'is-unavailable': page <= 1 }"
                :disabled="page <= 1"
                @click="goToPreviousPage"
              />
              <span class="activity-page-indicator">{{ page }} / {{ totalPages }}</span>
              <AppButton
                pill
                icon="chevronRight"
                label="下一頁"
                :class="{ 'is-unavailable': page >= totalPages }"
                :disabled="page >= totalPages"
                @click="goToNextPage"
              />
            </div>
          </div>
        </template>
      </section>
    </PanelCard>

    <ActivityFormDialog
      v-if="isDialogOpen"
      :form="form"
      :editing-activity-id="editingActivityId"
      :form-mode="formMode"
      :is-saving="isSaving"
      :deleting-activity-id="deletingActivityId"
      :error-message="errorMessage"
      :activity-types="activityTypes"
      :animate-types="animateTypes"
      :activity-status-options="activityStatusOptions"
      :is-loading-activity-types="isLoadingActivityTypes"
      :is-loading-animate-types="isLoadingAnimateTypes"
      :selected-image-file="selectedImageFile"
      :activity-image-preview="activityImagePreview"
      :calendar-weekdays="calendarWeekdays"
      :is-range-open="isRangeOpen"
      :get-activity-range-label="getActivityRangeLabel"
      :get-official-shipping-range-label="getOfficialShippingRangeLabel"
      :get-range-month-label="getRangeMonthLabel"
      :get-range-calendar-days="getRangeCalendarDays"
      :is-range-day-start="isRangeDayStart"
      :is-range-day-end="isRangeDayEnd"
      :is-range-day-in-range="isRangeDayInRange"
      :is-range-day-selected="isRangeDaySelected"
      :get-range-start-label="getRangeStartLabel"
      :get-range-end-label="getRangeEndLabel"
      :is-select-open="isSelectOpen"
      :get-activity-type-select-label="getActivityTypeSelectLabel"
      :get-animate-type-select-label="getAnimateTypeSelectLabel"
      :get-status-select-label="getStatusSelectLabel"
      @close="closeDialog"
      @submit="saveActivity"
      @delete="deleteEditingActivity"
      @toggle-range="toggleRangePicker"
      @shift-range="shiftRangeMonth"
      @select-range-date="handleFormRangeSelect"
      @close-range="closeRangePicker"
      @toggle-select="toggleCustomSelect"
      @select-option="selectCustomOption"
      @image-change="onActivityImageChange"
    />

    <ActivityTrashDialog
      v-if="isTrashDialogOpen"
      :activities="deletedActivities"
      :is-loading="isLoadingDeletedActivities"
      :error-message="trashErrorMessage"
      :restoring-activity-id="restoringActivityId"
      @close="closeTrashDialog"
      @restore="restoreActivity"
    />

    <ActivityDetailDrawer
      v-if="detailActivity"
      :activity="detailActivity"
      :get-activity-type-name="getActivityTypeName"
      :get-animate-type-name="getAnimateTypeName"
      :sanitize-html="sanitizeHtml"
      :strip-html="stripHtml"
      :has-previous="hasPreviousDetailActivity"
      :has-next="hasNextDetailActivity"
      :position-label="detailActivityPositionLabel"
      @close="closeActivityDetail"
      @previous="showPreviousDetailActivity"
      @next="showNextDetailActivity"
      @edit="editFromActivityDetail"
      @copy="copyFromActivityDetail"
      @copy-form-link="copyFormLinkFromActivityDetail"
      @manage-products="manageProductsFromActivityDetail"
    />

    <ActivityDeleteConfirmDialog
      v-if="isDeleteConfirmDialogOpen"
      :activity="pendingDeleteActivity"
      @close="resolveDeleteConfirm(false)"
      @confirm="resolveDeleteConfirm(true)"
    />
  </PageShell>
</template>

<style scoped lang="scss" src="../styles/activity-list.scss"></style>
