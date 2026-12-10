<script setup>
import { computed, onMounted, reactive, ref, watch } from 'vue'
import AppButton from '@/shared/components/AppButton.vue'
import CustomSelect from '@/shared/components/CustomSelect.vue'
import IconButton from '@/shared/components/IconButton.vue'
import MessageBlock from '@/shared/components/MessageBlock.vue'
import { formatNumber } from '@/shared/utils/format'
import RecipientPicker from '@/modules/coupon/components/RecipientPicker.vue'
import { issueMemberCoupons, listCouponTypes } from '@/modules/coupon/api/couponApi'
import {
  addDaysToDateString,
  formatCouponTypeOptionLabel,
  getDefaultExpiryDate,
  getTaiwanDateString,
} from '@/modules/coupon/utils/couponDisplay'
import {
  COUPON_LIMITS,
  buildIssuePayload,
  buildIssueResultMessage,
  countCharacters,
  validateIssueForm,
} from '@/modules/coupon/utils/couponForm'

// 手動發券（畫面 A3 / A4-2）。從券種列表打開會帶好券種；從顧客詳情打開會帶好會員、挑會員區先收起來
// （按「＋ 加其他會員」才展開）。同一券種、到期日、原因，一個交易全部發或全部不發（後端）。
// 到期日預設＝台灣今天 + 券種有效天數，不能早於台灣今天（不看電腦時區）。
const props = defineProps({
  // [{ id, name, displayName }]
  presetMembers: {
    type: Array,
    default: () => [],
  },
  presetCouponTypeId: {
    type: Number,
    default: null,
  },
})

const emit = defineEmits(['close', 'issued'])

// 發給誰的名單最多顯示幾個標籤，其餘只顯示人數（一次最多 1,000 位）。
const MAX_VISIBLE_CHIPS = 40

const couponTypes = ref([])
const isLoadingTypes = ref(false)
const isTypeSelectOpen = ref(false)
const selectedMembers = ref(props.presetMembers.map((member) => ({ ...member })))
const isPickerOpen = ref(!props.presetMembers.length)
const isSubmitting = ref(false)
const errorMessage = ref('')
const today = getTaiwanDateString()
const maxExpiryDate = addDaysToDateString(today, COUPON_LIMITS.MAX_VALID_DAYS)

const form = reactive({
  couponTypeId: null,
  expiresOn: '',
  reason: '',
  notifyLine: true,
  lineMessage: '',
})

const selectedIds = computed(() => selectedMembers.value.map((member) => member.id))
const selectedCount = computed(() => selectedMembers.value.length)
const visibleMembers = computed(() => selectedMembers.value.slice(0, MAX_VISIBLE_CHIPS))
const hiddenMemberCount = computed(() => Math.max(0, selectedCount.value - MAX_VISIBLE_CHIPS))
const selectedType = computed(() => couponTypes.value.find((type) => type.id === form.couponTypeId) || null)
const lineMessageLength = computed(() => countCharacters(form.lineMessage.trim()))
const reasonLength = computed(() => countCharacters(form.reason.trim()))

const getMemberLabel = (member) => member.name || member.displayName || `會員 #${member.id}`

// 換券種時到期日回到預設值
watch(
  () => form.couponTypeId,
  () => {
    if (selectedType.value) form.expiresOn = getDefaultExpiryDate(selectedType.value.validDays)
  },
)

const loadCouponTypes = async () => {
  isLoadingTypes.value = true
  try {
    const items = await listCouponTypes()
    couponTypes.value = items.filter((type) => type.isActive)
    const preset = couponTypes.value.find((type) => type.id === props.presetCouponTypeId)
    form.couponTypeId = preset?.id ?? null
  } catch (err) {
    errorMessage.value = err?.message || '載入券種失敗。'
  } finally {
    isLoadingTypes.value = false
  }
}

const selectCouponType = (id) => {
  form.couponTypeId = id
  isTypeSelectOpen.value = false
}

const addMembers = (members) => {
  const existing = new Set(selectedIds.value)
  const additions = members
    .filter((member) => !existing.has(member.id))
    .map(({ id, name, displayName }) => ({ id, name, displayName }))
  selectedMembers.value = [...selectedMembers.value, ...additions]
}

const removeMembers = (members) => {
  const removing = new Set(members.map((member) => member.id))
  selectedMembers.value = selectedMembers.value.filter((member) => !removing.has(member.id))
}

const toggleMember = (member, checked) => (checked ? addMembers([member]) : removeMembers([member]))

const clearMembers = () => {
  selectedMembers.value = []
}

const submit = async () => {
  if (isSubmitting.value) return
  const values = { ...form, memberIds: selectedIds.value }
  errorMessage.value = validateIssueForm(values)
  if (errorMessage.value) return

  isSubmitting.value = true
  try {
    const response = await issueMemberCoupons(buildIssuePayload(values))
    const result = response?.data || {}
    emit('issued', { result, message: buildIssueResultMessage(result, form.notifyLine) })
  } catch (err) {
    errorMessage.value = err?.message || '發券失敗，這次一張都沒有發出。'
  } finally {
    isSubmitting.value = false
  }
}

onMounted(loadCouponTypes)
</script>

<template>
  <!-- 發送中不能關（關了也不會中斷請求，只會看不到結果） -->
  <div class="coupon-modal-backdrop" @click.self="!isSubmitting && $emit('close')">
    <section
      class="coupon-dialog coupon-dialog--wide"
      role="dialog"
      aria-modal="true"
      aria-labelledby="issue-coupon-title"
    >
      <div class="coupon-dialog__heading">
        <h2 id="issue-coupon-title">手動發券</h2>
        <IconButton variant="soft-close" aria-label="關閉" :disabled="isSubmitting" @click="$emit('close')" />
      </div>

      <div class="coupon-field" role="group" aria-labelledby="issue-members-label">
        <span id="issue-members-label">發給（{{ formatNumber(selectedCount) }} 位）</span>
        <div class="issue-members">
          <span v-for="member in visibleMembers" :key="member.id" class="issue-chip">
            {{ getMemberLabel(member) }} <small>#{{ member.id }}</small>
            <button type="button" :aria-label="`移除 ${getMemberLabel(member)}`" @click="removeMembers([member])">✕</button>
          </span>
          <span v-if="hiddenMemberCount" class="issue-chip issue-chip--more">…等 {{ formatNumber(hiddenMemberCount) }} 位</span>
          <span v-if="!selectedCount" class="issue-members__empty">還沒有勾選會員，請用下面的搜尋或條件找人。</span>
          <button v-if="!isPickerOpen" class="issue-members__link" type="button" @click="isPickerOpen = true">＋ 加其他會員</button>
          <button v-if="selectedCount > 1" class="issue-members__link" type="button" @click="clearMembers">清除全部</button>
        </div>
      </div>

      <RecipientPicker
        v-if="isPickerOpen"
        :selected-ids="selectedIds"
        @toggle="toggleMember"
        @select-all="addMembers"
        @unselect-all="removeMembers"
      />

      <div class="coupon-field">
        <span>券種（只列啟用中的）</span>
        <CustomSelect
          :label="isLoadingTypes ? '讀取中...' : formatCouponTypeOptionLabel(selectedType) || (couponTypes.length ? '請選擇券種' : '沒有啟用中的券種')"
          :open="isTypeSelectOpen"
          :disabled="isLoadingTypes || !couponTypes.length"
          tone="coupons"
          @toggle="isTypeSelectOpen = !isTypeSelectOpen"
        >
          <button
            v-for="type in couponTypes"
            :key="type.id"
            class="custom-select-option"
            type="button"
            role="option"
            :aria-selected="type.id === form.couponTypeId"
            @click="selectCouponType(type.id)"
          >
            {{ formatCouponTypeOptionLabel(type) }}
          </button>
        </CustomSelect>
      </div>

      <label class="coupon-field">
        <span>到期日</span>
        <input v-model="form.expiresOn" type="date" :min="today" :max="maxExpiryDate" :disabled="!selectedType" />
        <span class="coupon-field__hint">
          預設＝今天＋券種有效天數，可以改（不能早於今天）。「今天」用台灣時間算；到期日當天 23:59（台灣時間）前都能用。
        </span>
      </label>

      <label class="coupon-field">
        <span>發放原因（必填，內部紀錄，顧客看不到）</span>
        <textarea v-model="form.reason" rows="2" placeholder="例如：12 月壽星生日禮、客訴補償 CC2026…" />
        <span class="coupon-field__hint" :class="{ 'is-over': reasonLength > COUPON_LIMITS.REASON_MAX_LENGTH }">
          {{ reasonLength }} / {{ COUPON_LIMITS.REASON_MAX_LENGTH }} 字
        </span>
      </label>

      <div class="coupon-preview">
        <label class="issue-line-toggle">
          <input v-model="form.notifyLine" type="checkbox" />
          <b>發券後傳 LINE 通知給會員</b>
        </label>
        <span v-if="form.notifyLine">
          最多傳送 {{ formatNumber(selectedCount) }} 則 LINE 訊息，會用到官方帳號的每月訊息額度（封鎖官方帳號的人不會算進額度）。
        </span>
        <span v-else>不傳通知，會員要到「我的優惠券」才看得到這張券。</span>
      </div>

      <label v-if="form.notifyLine" class="coupon-field">
        <span>給顧客的一句話（選填，會出現在 LINE 卡片上；發放原因不會）</span>
        <input v-model="form.lineMessage" type="text" placeholder="例如：生日快樂！送你一張回饋券，結帳時記得選用喔～" />
        <span class="coupon-field__hint" :class="{ 'is-over': lineMessageLength > COUPON_LIMITS.LINE_MESSAGE_MAX_LENGTH }">
          {{ lineMessageLength }} / {{ COUPON_LIMITS.LINE_MESSAGE_MAX_LENGTH }} 字
        </span>
      </label>

      <MessageBlock v-if="errorMessage" tone="error">{{ errorMessage }}</MessageBlock>

      <div class="coupon-dialog__actions">
        <AppButton pill :disabled="isSubmitting" @click="$emit('close')">取消</AppButton>
        <AppButton
          pill
          variant="primary"
          icon="ticket"
          :disabled="isSubmitting || !selectedCount || isLoadingTypes"
          :aria-busy="isSubmitting"
          @click="submit"
        >
          {{ isSubmitting ? '發券中...' : `發券（${formatNumber(selectedCount)} 位）` }}
        </AppButton>
      </div>
    </section>
  </div>
</template>

<style scoped lang="scss" src="../styles/coupon-dialog.scss"></style>
<style scoped lang="scss">
.issue-members {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}

.issue-chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  border: 1px solid #e3c3d1;
  border-radius: 999px;
  background: #fbf1f5;
  color: #5e1f3c;
  font-size: 0.86rem;
  font-weight: 750;
  padding: 3px 4px 3px 10px;
}

.issue-chip small {
  color: #7b5a69;
  font-weight: 600;
}

.issue-chip button {
  display: inline-grid;
  width: 22px;
  height: 22px;
  place-items: center;
  border: 0;
  border-radius: 999px;
  background: transparent;
  color: #8a3459;
  cursor: pointer;
  font-size: 0.78rem;
}

.issue-chip button:hover {
  background: #f3dde7;
}

.issue-chip--more {
  padding-right: 10px;
}

.issue-members__empty {
  color: #7b5a69;
  font-size: 0.86rem;
  font-weight: 600;
}

.issue-members__link {
  border: 1px dashed #d6a7bc;
  border-radius: 999px;
  background: #ffffff;
  color: #8a3459;
  cursor: pointer;
  font: inherit;
  font-size: 0.85rem;
  font-weight: 800;
  padding: 4px 12px;
}

.issue-members__link:hover {
  border-style: solid;
  background: #fbf1f5;
}

.coupon-preview {
  display: grid;
  gap: 4px;
}

.issue-line-toggle {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  cursor: pointer;
}

.issue-line-toggle input {
  width: 18px;
  height: 18px;
  accent-color: #a8456f;
}
</style>
