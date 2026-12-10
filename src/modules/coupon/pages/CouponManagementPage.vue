<script setup>
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import PageShell from '@/shared/components/PageShell.vue'
import PanelCard from '@/shared/components/PanelCard.vue'
import AppButton from '@/shared/components/AppButton.vue'
import CustomSelect from '@/shared/components/CustomSelect.vue'
import MessageBlock from '@/shared/components/MessageBlock.vue'
import { useDialogScrollLock } from '@/shared/composables/useDialogScrollLock'
import { NAV_ICON_PATHS } from '@/shared/constants/navigation'
import { ROUTE_NAMES } from '@/shared/constants/routes'
import { formatNumber } from '@/shared/utils/format'
import CouponTypeTable from '@/modules/coupon/components/CouponTypeTable.vue'
import CouponTypeFormDialog from '@/modules/coupon/components/CouponTypeFormDialog.vue'
import IssueCouponDialog from '@/modules/coupon/components/IssueCouponDialog.vue'
import MemberCouponTable from '@/modules/coupon/components/MemberCouponTable.vue'
import RedemptionRuleTable from '@/modules/coupon/components/RedemptionRuleTable.vue'
import RedemptionRuleFormDialog from '@/modules/coupon/components/RedemptionRuleFormDialog.vue'
import InviteSettingsPanel from '@/modules/coupon/components/InviteSettingsPanel.vue'
import {
  createCouponType,
  createPointRedemptionRule,
  listCouponTypes,
  listMemberCoupons,
  listPointRedemptionRules,
  renameCouponType,
  setCouponTypeActive,
  setPointRedemptionRuleActive,
} from '@/modules/coupon/api/couponApi'
import { COUPON_STATUS_OPTIONS } from '@/modules/coupon/utils/couponDisplay'
import { buildRuleCreatedMessage, buildRuleToggleMessage } from '@/modules/coupon/utils/redemptionRuleForm'

// 優惠券管理（網址 /coupons/:tab）：「券種」＝新增、改名、啟用／停用、從列發券；「已發出的券」＝分頁列表，
// 可依狀態、券種、會員篩選；「點數兌換」（1C）＝兌換規則：新增（建立後不能改）、上架／下架；
// 「邀請好友」（1D）＝唯一一組邀請設定與邀請紀錄（InviteSettingsPanel，?inviter= 只看某位邀請人）。
// 規則都在後端（AdminAPI Application/Coupons、Application/Points、Application/Invites）。
const COUPON_TABS = Object.freeze([
  { key: 'types', label: '券種' },
  { key: 'issued', label: '已發出的券' },
  { key: 'redemption', label: '點數兌換' },
  { key: 'invites', label: '邀請好友' },
])
const DEFAULT_TAB = COUPON_TABS[0].key
const ISSUED_PAGE_SIZE = 30

const route = useRoute()
const router = useRouter()

const statusMessage = ref('')
const errorMessage = ref('')

// 券種
const couponTypes = ref([])
const isLoadingTypes = ref(false)
const mutatingId = ref(null)
let typesToken = 0

// 新增 / 改名對話框：couponType 有值＝改名
const formDialog = reactive({ isOpen: false, couponType: null, isSaving: false, error: '' })
// 發券對話框
const issueDialog = reactive({ isOpen: false, presetCouponTypeId: null })

// 已發出的券
const issued = reactive({ items: [], page: 1, totalCount: 0, totalPages: 0, isLoading: false, isLoaded: false })
const issuedFilters = reactive({ status: '', couponTypeId: null, memberId: null })
const memberIdInput = ref('')
const isTypeFilterOpen = ref(false)
let issuedToken = 0

// 點數兌換規則（第一次切到「點數兌換」才載入）
const rules = reactive({ items: [], isLoading: false, isLoaded: false, mutatingId: null })
const ruleDialog = reactive({ isOpen: false, isSaving: false, error: '' })
let rulesToken = 0

const isKnownTab = (key) => COUPON_TABS.some((tab) => tab.key === key)
const activeTabKey = computed(() => (isKnownTab(route.params.tab) ? route.params.tab : DEFAULT_TAB))
const activeCount = computed(() => couponTypes.value.filter((type) => type.isActive).length)
const activeCouponTypes = computed(() => couponTypes.value.filter((type) => type.isActive))
const typeFilterLabel = computed(
  () => couponTypes.value.find((type) => type.id === issuedFilters.couponTypeId)?.name || '全部券種',
)
const issuedEmptyText = computed(() =>
  issuedFilters.status || issuedFilters.couponTypeId || issuedFilters.memberId
    ? '沒有符合條件的券。'
    : '還沒有發出任何券。',
)
const issuedSummary = computed(() => {
  if (!issued.totalCount) return ''
  const start = (issued.page - 1) * ISSUED_PAGE_SIZE + 1
  const end = Math.min(start + ISSUED_PAGE_SIZE - 1, issued.totalCount)
  return `第 ${formatNumber(start)}-${formatNumber(end)} 張，共 ${formatNumber(issued.totalCount)} 張`
})

useDialogScrollLock(() => formDialog.isOpen || issueDialog.isOpen || ruleDialog.isOpen)

const clearMessages = () => {
  statusMessage.value = ''
  errorMessage.value = ''
}

// 邀請好友分頁回報的訊息
const showInviteStatus = (message) => {
  errorMessage.value = ''
  statusMessage.value = message
}

const showInviteError = (message) => {
  errorMessage.value = message
}

const loadCouponTypes = async () => {
  const token = ++typesToken
  isLoadingTypes.value = true
  try {
    const items = await listCouponTypes()
    if (token !== typesToken) return
    couponTypes.value = items
  } catch (err) {
    if (token !== typesToken) return
    errorMessage.value = err?.message || '載入券種失敗。'
  } finally {
    if (token === typesToken) isLoadingTypes.value = false
  }
}

const loadIssued = async (allowPageCorrection = true) => {
  const token = ++issuedToken
  issued.isLoading = true
  try {
    const result = await listMemberCoupons({
      page: issued.page,
      pageSize: ISSUED_PAGE_SIZE,
      memberId: issuedFilters.memberId || undefined,
      couponTypeId: issuedFilters.couponTypeId || undefined,
      status: issuedFilters.status || undefined,
    })
    if (token !== issuedToken) return
    issued.items = result.items || []
    issued.totalCount = result.totalCount || 0
    issued.totalPages = result.totalPages || 0
    issued.isLoaded = true
    if (allowPageCorrection && issued.totalPages > 0 && issued.page > issued.totalPages) {
      issued.page = issued.totalPages
      await loadIssued(false)
    }
  } catch (err) {
    if (token !== issuedToken) return
    errorMessage.value = err?.message || '載入已發出的券失敗。'
    issued.items = []
    issued.totalCount = 0
    issued.totalPages = 0
  } finally {
    if (token === issuedToken) issued.isLoading = false
  }
}

const reloadIssuedFromFirstPage = () => {
  issued.page = 1
  loadIssued()
}

const loadRules = async () => {
  const token = ++rulesToken
  rules.isLoading = true
  try {
    const items = await listPointRedemptionRules()
    if (token !== rulesToken) return
    rules.items = items
    rules.isLoaded = true
  } catch (err) {
    if (token !== rulesToken) return
    errorMessage.value = err?.message || '載入兌換規則失敗。'
  } finally {
    if (token === rulesToken) rules.isLoading = false
  }
}

const selectTab = (key) => {
  if (key === activeTabKey.value) return
  router.replace({ name: ROUTE_NAMES.COUPONS, params: { tab: key } })
}

// 開關：切換後直接存；失敗時列表維持原值（沒有先改畫面）並顯示錯誤。
const toggleCouponType = async (item) => {
  if (mutatingId.value != null) return
  const nextActive = !item.isActive
  mutatingId.value = item.id
  clearMessages()
  try {
    const response = await setCouponTypeActive(item.id, nextActive)
    const updated = response?.data?.id ? response.data : { ...item, isActive: nextActive }
    couponTypes.value = couponTypes.value.map((type) => (type.id === item.id ? updated : type))
    statusMessage.value = nextActive
      ? `已啟用「${item.name}」。`
      : `已停用「${item.name}」：不能再發，已發出的券照常能用。`
    // 停用券種時後端會把它的兌換規則一起下架，規則列表要重抓
    if (!nextActive && rules.isLoaded) loadRules()
  } catch (err) {
    errorMessage.value = err?.message || (nextActive ? '啟用失敗。' : '停用失敗。')
  } finally {
    mutatingId.value = null
  }
}

const openCreateDialog = () => {
  clearMessages()
  Object.assign(formDialog, { isOpen: true, couponType: null, isSaving: false, error: '' })
}

const openRenameDialog = (item) => {
  clearMessages()
  Object.assign(formDialog, { isOpen: true, couponType: item, isSaving: false, error: '' })
}

const closeFormDialog = () => {
  if (formDialog.isSaving) return
  Object.assign(formDialog, { isOpen: false, couponType: null, error: '' })
}

const submitFormDialog = async (payload) => {
  if (formDialog.isSaving) return
  const renaming = formDialog.couponType
  formDialog.isSaving = true
  formDialog.error = ''
  try {
    if (renaming) await renameCouponType(renaming.id, payload.name)
    else await createCouponType(payload)
    formDialog.isSaving = false
    closeFormDialog()
    statusMessage.value = renaming ? `已改名為「${payload.name}」。` : `已新增券種「${payload.name}」。`
    await loadCouponTypes()
    // 已發出的券、兌換規則列表會顯示券種名稱，改名後要重抓
    if (renaming && issued.isLoaded) loadIssued()
    if (renaming && rules.isLoaded) loadRules()
  } catch (err) {
    formDialog.error = err?.message || '儲存失敗。'
  } finally {
    formDialog.isSaving = false
  }
}

const openIssueDialog = (item = null) => {
  clearMessages()
  issueDialog.presetCouponTypeId = item?.id ?? null
  issueDialog.isOpen = true
}

const closeIssueDialog = () => {
  issueDialog.isOpen = false
  issueDialog.presetCouponTypeId = null
}

const onIssued = ({ message }) => {
  closeIssueDialog()
  statusMessage.value = message
  loadCouponTypes()
  if (issued.isLoaded) reloadIssuedFromFirstPage()
}

// 規則上架／下架：和券種開關一樣，成功才改列表。上架被擋（券種停用 400、同券種已有上架規則 409）時
// 顯示後端訊息並重抓列表（別的管理員可能剛改過）。
const toggleRule = async (item) => {
  if (rules.mutatingId != null || !item.couponTypeIsActive) return
  const nextActive = !item.isActive
  rules.mutatingId = item.id
  clearMessages()
  try {
    await setPointRedemptionRuleActive(item.id, nextActive)
    statusMessage.value = buildRuleToggleMessage(item, nextActive)
  } catch (err) {
    errorMessage.value = err?.message || (nextActive ? '上架失敗。' : '下架失敗。')
  } finally {
    rules.mutatingId = null
  }
  // 列表排序依上架狀態，成功或失敗都重抓
  await loadRules()
}

const openRuleDialog = () => {
  clearMessages()
  Object.assign(ruleDialog, { isOpen: true, isSaving: false, error: '' })
  // 券種可能在別的分頁或別的管理員那邊改過，打開時順便更新（對話框只列啟用中的）
  loadCouponTypes()
}

const closeRuleDialog = () => {
  if (ruleDialog.isSaving) return
  Object.assign(ruleDialog, { isOpen: false, error: '' })
}

const submitRuleDialog = async (payload) => {
  if (ruleDialog.isSaving) return
  ruleDialog.isSaving = true
  ruleDialog.error = ''
  try {
    const response = await createPointRedemptionRule(payload)
    const created = response?.data
    ruleDialog.isSaving = false
    closeRuleDialog()
    statusMessage.value = created?.id
      ? buildRuleCreatedMessage(created)
      : `已新增兌換規則：${payload.points} 點。`
    await loadRules()
  } catch (err) {
    ruleDialog.error = err?.message || '建立失敗。'
    // 409（同券種已有上架規則）時列表可能已過期，重抓讓對話框的提示跟上
    loadRules()
  } finally {
    ruleDialog.isSaving = false
  }
}

const selectStatusFilter = (status) => {
  if (issuedFilters.status === status) return
  issuedFilters.status = status
  reloadIssuedFromFirstPage()
}

const selectTypeFilter = (id) => {
  isTypeFilterOpen.value = false
  if (issuedFilters.couponTypeId === id) return
  issuedFilters.couponTypeId = id
  reloadIssuedFromFirstPage()
}

const applyMemberFilter = () => {
  const raw = memberIdInput.value.trim()
  if (!raw) {
    issuedFilters.memberId = null
  } else {
    const id = Number(raw)
    if (!Number.isInteger(id) || id <= 0) {
      errorMessage.value = '會員編號要是正整數。'
      return
    }
    issuedFilters.memberId = id
  }
  errorMessage.value = ''
  reloadIssuedFromFirstPage()
}

const clearMemberFilter = () => {
  memberIdInput.value = ''
  applyMemberFilter()
}

const goToIssuedPage = (page) => {
  const maxPage = Math.max(1, issued.totalPages)
  if (page < 1 || page > maxPage || issued.isLoading) return
  issued.page = page
  loadIssued()
}

// 網址的 tab 不認得（或沒給）時導回券種；第一次切到「已發出的券」「點數兌換」才載入。
watch(
  () => route.params.tab,
  (tab) => {
    if (!isKnownTab(tab)) {
      router.replace({ name: ROUTE_NAMES.COUPONS, params: { tab: DEFAULT_TAB } })
      return
    }
    isTypeFilterOpen.value = false
    if (tab === 'issued' && !issued.isLoaded && !issued.isLoading) loadIssued()
    if (tab === 'redemption' && !rules.isLoaded && !rules.isLoading) loadRules()
  },
  { immediate: true },
)

onMounted(loadCouponTypes)
</script>

<template>
  <PageShell class="coupons-page">
    <section class="coupons-hero">
      <div class="coupons-hero__title">
        <span class="coupons-hero__icon" aria-hidden="true">
          <svg viewBox="0 0 24 24">
            <path v-for="path in NAV_ICON_PATHS.ticket" :key="path" :d="path" />
          </svg>
        </span>
        <div>
          <h1>優惠券與點數</h1>
          <p>建立券種、手動發券給會員、設定點數兌換規則與邀請好友，查看每張券的使用狀況與 LINE 通知結果。</p>
        </div>
      </div>
    </section>

    <div class="coupons-tabs" role="tablist" aria-label="優惠券分頁">
      <button
        v-for="tab in COUPON_TABS"
        :key="tab.key"
        class="coupons-tab"
        :class="{ 'is-active': tab.key === activeTabKey }"
        type="button"
        role="tab"
        :aria-selected="tab.key === activeTabKey"
        @click="selectTab(tab.key)"
      >
        <span>{{ tab.label }}</span>
        <span v-if="tab.key === 'types'" class="coupons-tab__count" :title="`啟用中 ${activeCount} 種`">
          {{ isLoadingTypes && !couponTypes.length ? '–' : activeCount }}
        </span>
      </button>
    </div>

    <MessageBlock v-if="errorMessage" tone="error">{{ errorMessage }}</MessageBlock>
    <MessageBlock v-if="statusMessage" tone="success">{{ statusMessage }}</MessageBlock>

    <PanelCard v-if="activeTabKey === 'types'" accent class="coupons-panel" role="tabpanel" aria-label="券種">
      <div class="coupons-panel__heading">
        <div class="coupons-panel__title">
          <h2>券種</h2>
          <p>券種發出後不能改折扣、門檻、天數，只能改名稱或停用；要改數值請停用後新增一個。</p>
        </div>
        <AppButton variant="primary" icon="plus" label="新增券種" @click="openCreateDialog" />
      </div>

      <CouponTypeTable
        :items="couponTypes"
        :is-loading="isLoadingTypes"
        :mutating-id="mutatingId"
        @toggle="toggleCouponType"
        @rename="openRenameDialog"
        @issue="openIssueDialog"
      />

      <p class="coupons-note">開關＝啟用／停用（停用只是不能再發，已發出的券照常能用）；票券圖示＝發券。</p>
    </PanelCard>

    <PanelCard v-else-if="activeTabKey === 'issued'" accent class="coupons-panel" role="tabpanel" aria-label="已發出的券">
      <div class="coupons-panel__heading">
        <div class="coupons-panel__title">
          <h2>已發出的券</h2>
          <p>依發出時間新到舊。狀態依現在時間計算；到期日是台灣日期，當天 23:59 前都能用。</p>
        </div>
        <AppButton variant="primary" icon="ticket" label="發券" :disabled="!activeCount" @click="openIssueDialog()" />
      </div>

      <div class="coupons-toolbar">
        <div class="coupons-status" role="group" aria-label="狀態">
          <button
            type="button"
            :class="{ 'is-active': !issuedFilters.status }"
            :aria-pressed="!issuedFilters.status"
            @click="selectStatusFilter('')"
          >
            全部
          </button>
          <button
            v-for="option in COUPON_STATUS_OPTIONS"
            :key="option.value"
            type="button"
            :class="{ 'is-active': issuedFilters.status === option.value }"
            :aria-pressed="issuedFilters.status === option.value"
            @click="selectStatusFilter(option.value)"
          >
            {{ option.label }}
          </button>
        </div>

        <div class="coupons-type-filter">
          <CustomSelect
            :label="typeFilterLabel"
            :open="isTypeFilterOpen"
            tone="coupons"
            @toggle="isTypeFilterOpen = !isTypeFilterOpen"
          >
            <button class="custom-select-option" type="button" role="option" @click="selectTypeFilter(null)">
              全部券種
            </button>
            <button
              v-for="type in couponTypes"
              :key="type.id"
              class="custom-select-option"
              type="button"
              role="option"
              :aria-selected="type.id === issuedFilters.couponTypeId"
              @click="selectTypeFilter(type.id)"
            >
              {{ type.name }}{{ type.isActive ? '' : '（已停用）' }}
            </button>
          </CustomSelect>
        </div>

        <form class="coupons-member-filter" @submit.prevent="applyMemberFilter">
          <input
            v-model="memberIdInput"
            type="search"
            inputmode="numeric"
            placeholder="會員編號"
            aria-label="依會員編號篩選"
          />
          <AppButton type="submit" icon="search" label="套用會員篩選" />
          <AppButton v-if="issuedFilters.memberId" label="清除會員篩選" icon="close" @click="clearMemberFilter" />
        </form>
      </div>

      <MemberCouponTable :items="issued.items" :is-loading="issued.isLoading" :empty-text="issuedEmptyText" />

      <div v-if="issued.totalCount" class="coupons-pager">
        <span>{{ issuedSummary }}</span>
        <div class="coupons-pager__actions">
          <AppButton
            pill
            icon="chevronLeft"
            label="上一頁"
            :class="{ 'is-unavailable': issued.page <= 1 }"
            :disabled="issued.page <= 1 || issued.isLoading"
            @click="goToIssuedPage(issued.page - 1)"
          />
          <span class="coupons-pager__indicator">{{ issued.page }} / {{ Math.max(1, issued.totalPages) }}</span>
          <AppButton
            pill
            icon="chevronRight"
            label="下一頁"
            :class="{ 'is-unavailable': issued.page >= issued.totalPages }"
            :disabled="issued.page >= issued.totalPages || issued.isLoading"
            @click="goToIssuedPage(issued.page + 1)"
          />
        </div>
      </div>
    </PanelCard>

    <PanelCard v-else-if="activeTabKey === 'invites'" accent class="coupons-panel" role="tabpanel" aria-label="邀請好友">
      <!-- 每次切進來都重新載入設定與紀錄（v-if 重新掛載） -->
      <InviteSettingsPanel
        :coupon-types="couponTypes"
        @status="showInviteStatus"
        @error="showInviteError"
        @clear-messages="clearMessages"
        @refresh-coupon-types="loadCouponTypes"
      />
    </PanelCard>

    <PanelCard v-else accent class="coupons-panel" role="tabpanel" aria-label="點數兌換">
      <div class="coupons-panel__heading">
        <div class="coupons-panel__title">
          <h2>點數兌換</h2>
          <p>顧客在集點卡用點數換券。規則只綁一個券種，券的內容直接帶券種的；同一個券種只能有一條上架中的規則。</p>
        </div>
        <AppButton
          variant="primary"
          icon="plus"
          :label="activeCount ? '新增兌換規則' : '沒有啟用中的券種，請先到「券種」新增或啟用'"
          :disabled="!activeCount"
          @click="openRuleDialog"
        />
      </div>

      <RedemptionRuleTable
        :items="rules.items"
        :is-loading="rules.isLoading"
        :mutating-id="rules.mutatingId"
        @toggle="toggleRule"
      />

      <p class="coupons-note">
        開關＝上架／下架（下架後顧客不能再換，已換出的券照常能用）；券種停用時規則會一起下架、開關鎖住，券種重新啟用後要自己再上架。
        規則建立後不能改，要改請下架後新增一條。兌換出的券原因由系統填「點數兌換」，不傳 LINE 通知。
      </p>
    </PanelCard>

    <CouponTypeFormDialog
      v-if="formDialog.isOpen"
      :coupon-type="formDialog.couponType"
      :is-saving="formDialog.isSaving"
      :error-message="formDialog.error"
      @submit="submitFormDialog"
      @close="closeFormDialog"
    />

    <IssueCouponDialog
      v-if="issueDialog.isOpen"
      :preset-coupon-type-id="issueDialog.presetCouponTypeId"
      @close="closeIssueDialog"
      @issued="onIssued"
    />

    <RedemptionRuleFormDialog
      v-if="ruleDialog.isOpen"
      :coupon-types="activeCouponTypes"
      :rules="rules.items"
      :is-saving="ruleDialog.isSaving"
      :error-message="ruleDialog.error"
      @submit="submitRuleDialog"
      @close="closeRuleDialog"
    />
  </PageShell>
</template>

<style scoped lang="scss" src="../styles/coupons.scss"></style>
