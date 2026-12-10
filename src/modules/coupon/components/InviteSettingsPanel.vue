<script setup>
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import AppButton from '@/shared/components/AppButton.vue'
import CustomSelect from '@/shared/components/CustomSelect.vue'
import MessageBlock from '@/shared/components/MessageBlock.vue'
import { ROUTE_NAMES } from '@/shared/constants/routes'
import { formatDateTime, formatNumber } from '@/shared/utils/format'
import MemberInviteTable from '@/modules/coupon/components/MemberInviteTable.vue'
import { getInviteSettings, listMemberInvites, updateInviteSettings } from '@/modules/coupon/api/couponApi'
import {
  INVITE_KEYWORD_MAX_LENGTH,
  buildInviteCouponTypeOptions,
  buildInviteSavedMessage,
  buildInviteSettingsPayload,
  createInviteSettingsForm,
  formatInviteMemberName,
  formatInviteSettingsUpdated,
  getInviteInactiveWarning,
  isInviteSettingsDirty,
  normalizeInviteKeyword,
  parseInviterFilter,
  validateInviteSettingsForm,
} from '@/modules/coupon/utils/inviteSettings'

// 「邀請好友」分頁（畫面 A8，1D）：上半是唯一一組設定（開關＋兩個券種），下半是邀請紀錄。
// 規則都在後端（AdminAPI Application/Invites）；前端檢查只是先擋，訊息和後端一樣。
// 網址 ?inviter=會員id 時只看那位邀請人的紀錄（顧客詳情「邀請了 N 位 → 查看」帶過來）。
const props = defineProps({
  // 全部券種（含停用中的，選單自己篩）
  couponTypes: {
    type: Array,
    required: true,
  },
})

const emit = defineEmits(['status', 'error', 'clear-messages', 'refresh-coupon-types'])

const RECORDS_PAGE_SIZE = 30
const ENABLE_OPTIONS = Object.freeze([
  { value: true, label: '開啟' },
  { value: false, label: '關閉' },
])
const COUPON_FIELDS = Object.freeze([
  { key: 'inviterCouponTypeId', label: '邀請人拿到', placeholder: '請選擇邀請人拿到的券種' },
  { key: 'inviteeCouponTypeId', label: '被邀請人拿到', placeholder: '請選擇被邀請人拿到的券種' },
])

const route = useRoute()
const router = useRouter()

// 設定
const settings = ref(null)
const isLoadingSettings = ref(false)
const isSettingsLoaded = ref(false)
const isSaving = ref(false)
const formError = ref('')
const openSelectKey = ref(null)
const form = reactive(createInviteSettingsForm(null))
let settingsToken = 0

// 邀請紀錄
const records = reactive({ items: [], page: 1, totalCount: 0, totalPages: 0, isLoading: false })
const keywordInput = ref('')
const appliedKeyword = ref('')
let recordsToken = 0

const inviterFilter = computed(() => parseInviterFilter(route.query.inviter))
const isDirty = computed(() => isInviteSettingsDirty(form, settings.value))
const inactiveWarning = computed(() => getInviteInactiveWarning(settings.value))
const updatedText = computed(() => formatInviteSettingsUpdated(settings.value, formatDateTime))
const activeTypeCount = computed(() => props.couponTypes.filter((type) => type.isActive).length)

const optionsFor = (key) => buildInviteCouponTypeOptions(props.couponTypes, form[key])

const selectLabelFor = (field) => {
  const id = form[field.key]
  if (!id) return activeTypeCount.value ? field.placeholder : '沒有啟用中的券種'
  return optionsFor(field.key).find((option) => option.value === id)?.label || `券種 #${id}`
}

const inviterFilterLabel = computed(() => {
  const id = inviterFilter.value
  if (!id) return ''
  const sample = records.items.find((item) => item.inviterMemberId === id)
  return sample ? `${formatInviteMemberName(sample.inviterName, sample.inviterDisplayName)} #${id}` : `會員 #${id}`
})

const recordsEmptyText = computed(() =>
  appliedKeyword.value || inviterFilter.value ? '沒有符合條件的邀請紀錄。' : '還沒有人用邀請碼。',
)

const recordsSummary = computed(() => {
  if (!records.totalCount) return ''
  const start = (records.page - 1) * RECORDS_PAGE_SIZE + 1
  const end = Math.min(start + RECORDS_PAGE_SIZE - 1, records.totalCount)
  return `第 ${formatNumber(start)}-${formatNumber(end)} 筆，共 ${formatNumber(records.totalCount)} 筆`
})

const resetForm = () => {
  Object.assign(form, createInviteSettingsForm(settings.value))
  formError.value = ''
  openSelectKey.value = null
}

const loadSettings = async () => {
  const token = ++settingsToken
  isLoadingSettings.value = true
  try {
    const result = await getInviteSettings()
    if (token !== settingsToken) return
    settings.value = result
    isSettingsLoaded.value = true
    resetForm()
  } catch (err) {
    if (token !== settingsToken) return
    emit('error', err?.message || '載入邀請設定失敗。')
  } finally {
    if (token === settingsToken) isLoadingSettings.value = false
  }
}

const loadRecords = async (allowPageCorrection = true) => {
  const token = ++recordsToken
  records.isLoading = true
  try {
    const result = await listMemberInvites({
      page: records.page,
      pageSize: RECORDS_PAGE_SIZE,
      inviterMemberId: inviterFilter.value || undefined,
      keyword: appliedKeyword.value || undefined,
    })
    if (token !== recordsToken) return
    records.items = result.items || []
    records.totalCount = result.totalCount || 0
    records.totalPages = result.totalPages || 0
    if (allowPageCorrection && records.totalPages > 0 && records.page > records.totalPages) {
      records.page = records.totalPages
      await loadRecords(false)
    }
  } catch (err) {
    if (token !== recordsToken) return
    emit('error', err?.message || '載入邀請紀錄失敗。')
    records.items = []
    records.totalCount = 0
    records.totalPages = 0
  } finally {
    if (token === recordsToken) records.isLoading = false
  }
}

const reloadRecordsFromFirstPage = () => {
  records.page = 1
  loadRecords()
}

const selectEnabled = (value) => {
  form.isEnabled = value
  formError.value = ''
}

const toggleSelect = (key) => {
  openSelectKey.value = openSelectKey.value === key ? null : key
}

const selectCouponType = (key, id) => {
  form[key] = id
  openSelectKey.value = null
  formError.value = ''
}

const saveSettings = async () => {
  if (isSaving.value || !isSettingsLoaded.value) return
  openSelectKey.value = null
  formError.value = validateInviteSettingsForm(form, props.couponTypes)
  if (formError.value) return

  isSaving.value = true
  emit('clear-messages')
  try {
    const response = await updateInviteSettings(buildInviteSettingsPayload(form))
    if (response?.data) {
      settings.value = response.data
      resetForm()
    } else {
      await loadSettings()
    }
    emit('status', buildInviteSavedMessage(settings.value))
  } catch (err) {
    formError.value = err?.message || '儲存失敗。'
    // 被擋多半是券種剛被停用或不見了（別的分頁或別的管理員），更新券種讓選單跟上；表單保留使用者改的內容
    emit('refresh-coupon-types')
  } finally {
    isSaving.value = false
  }
}

const applyKeyword = () => {
  keywordInput.value = normalizeInviteKeyword(keywordInput.value)
  if (appliedKeyword.value === keywordInput.value) {
    loadRecords()
    return
  }
  appliedKeyword.value = keywordInput.value
  reloadRecordsFromFirstPage()
}

const clearKeyword = () => {
  keywordInput.value = ''
  applyKeyword()
}

const clearInviterFilter = () => {
  router.replace({ name: ROUTE_NAMES.COUPONS, params: { tab: 'invites' } })
}

const goToRecordsPage = (page) => {
  const maxPage = Math.max(1, records.totalPages)
  if (page < 1 || page > maxPage || records.isLoading) return
  records.page = page
  loadRecords()
}

// 換了 ?inviter= （從顧客詳情過來、或清除篩選）就從第一頁重抓
watch(inviterFilter, (next, previous) => {
  if (next !== previous) reloadRecordsFromFirstPage()
})

onMounted(() => {
  loadSettings()
  loadRecords()
})
</script>

<template>
  <div class="invite-panel">
    <div class="coupons-panel__heading">
      <div class="coupons-panel__title">
        <h2>邀請好友</h2>
        <p>會員把自己的邀請碼分享給朋友；朋友第一次填會員資料時輸入邀請碼，兩邊各拿一張券。只有一組設定。</p>
      </div>
    </div>

    <form class="invite-settings" novalidate :aria-busy="isLoadingSettings" @submit.prevent="saveSettings">
      <div class="invite-settings__row">
        <div class="invite-field" role="group" aria-labelledby="invite-enabled-label">
          <span id="invite-enabled-label">邀請功能</span>
          <div class="invite-segment">
            <button
              v-for="option in ENABLE_OPTIONS"
              :key="option.label"
              type="button"
              :class="{ 'is-active': form.isEnabled === option.value }"
              :aria-pressed="form.isEnabled === option.value"
              :disabled="!isSettingsLoaded || isSaving"
              @click="selectEnabled(option.value)"
            >
              {{ option.label }}
            </button>
          </div>
        </div>

        <div v-for="field in COUPON_FIELDS" :key="field.key" class="invite-field">
          <span>{{ field.label }}<small>（只列啟用中的券種）</small></span>
          <CustomSelect
            :label="selectLabelFor(field)"
            :open="openSelectKey === field.key"
            :disabled="!isSettingsLoaded || isSaving"
            tone="coupons"
            @toggle="toggleSelect(field.key)"
          >
            <button
              v-for="option in optionsFor(field.key)"
              :key="option.value"
              class="custom-select-option"
              type="button"
              role="option"
              :aria-selected="option.value === form[field.key]"
              @click="selectCouponType(field.key, option.value)"
            >
              {{ option.label }}
            </button>
            <p v-if="!optionsFor(field.key).length" class="invite-select-empty">沒有啟用中的券種，請先到「券種」新增或啟用。</p>
          </CustomSelect>
        </div>
      </div>

      <p v-if="inactiveWarning" class="invite-warning" role="status">{{ inactiveWarning }}</p>

      <MessageBlock v-if="formError" tone="error">{{ formError }}</MessageBlock>

      <div class="invite-settings__actions">
        <span class="invite-settings__updated">
          {{ isLoadingSettings && !isSettingsLoaded ? '正在讀取設定...' : updatedText || '還沒有儲存過設定（目前是關閉）' }}
        </span>
        <div class="invite-settings__buttons">
          <AppButton v-if="isDirty" pill :disabled="isSaving" @click="resetForm">還原</AppButton>
          <AppButton
            pill
            type="submit"
            variant="primary"
            :disabled="!isSettingsLoaded || !isDirty || isSaving"
            :aria-busy="isSaving"
          >
            {{ isSaving ? '儲存中...' : '儲存設定' }}
          </AppButton>
        </div>
      </div>

      <p class="coupons-note">
        任一個券種被停用時，前台的邀請碼欄位自動不出現。改設定只影響之後的邀請，已發的券不變。
        邀請發的券不傳 LINE 通知；發放原因由系統填「邀請好友：被邀請人」「使用 邀請人 的邀請碼」，到期日＝綁定當天 + 券種天數。
      </p>
    </form>

    <div class="invite-records">
      <h3>邀請紀錄</h3>

      <div class="coupons-toolbar">
        <form class="coupons-member-filter" role="search" @submit.prevent="applyKeyword">
          <input
            v-model="keywordInput"
            type="search"
            :maxlength="INVITE_KEYWORD_MAX_LENGTH"
            placeholder="邀請人姓名、LINE 名稱、email 或電話"
            aria-label="搜尋邀請人"
          />
          <AppButton type="submit" icon="search" label="搜尋邀請人" />
          <AppButton v-if="appliedKeyword" icon="close" label="清除搜尋" @click="clearKeyword" />
        </form>

        <span v-if="inviterFilter" class="invite-filter-chip">
          只看邀請人：{{ inviterFilterLabel }}
          <button type="button" aria-label="清除邀請人篩選" @click="clearInviterFilter">×</button>
        </span>
      </div>

      <MemberInviteTable :items="records.items" :is-loading="records.isLoading" :empty-text="recordsEmptyText" />

      <div v-if="records.totalCount" class="coupons-pager">
        <span>{{ recordsSummary }}</span>
        <div class="coupons-pager__actions">
          <AppButton
            pill
            icon="chevronLeft"
            label="上一頁"
            :class="{ 'is-unavailable': records.page <= 1 }"
            :disabled="records.page <= 1 || records.isLoading"
            @click="goToRecordsPage(records.page - 1)"
          />
          <span class="coupons-pager__indicator">{{ records.page }} / {{ Math.max(1, records.totalPages) }}</span>
          <AppButton
            pill
            icon="chevronRight"
            label="下一頁"
            :class="{ 'is-unavailable': records.page >= records.totalPages }"
            :disabled="records.page >= records.totalPages || records.isLoading"
            @click="goToRecordsPage(records.page + 1)"
          />
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped lang="scss" src="../styles/coupons.scss"></style>
<style scoped lang="scss" src="../styles/invite-settings.scss"></style>
