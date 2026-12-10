<script setup>
import { computed, reactive, ref } from 'vue'
import AppButton from '@/shared/components/AppButton.vue'
import CustomSelect from '@/shared/components/CustomSelect.vue'
import IconButton from '@/shared/components/IconButton.vue'
import MessageBlock from '@/shared/components/MessageBlock.vue'
import {
  formatCouponCondition,
  formatCouponDiscount,
  formatCouponTypeOptionLabel,
} from '@/modules/coupon/utils/couponDisplay'
import {
  REDEMPTION_POINT_LIMITS,
  buildRedemptionRulePayload,
  createEmptyRedemptionRuleForm,
  findActiveRuleForCouponType,
  formatRedemptionPreview,
  getActiveRuleWarning,
  validateRedemptionRuleForm,
} from '@/modules/coupon/utils/redemptionRuleForm'

// 新增兌換規則（畫面 A6-1）：只有「需要幾點」「換成哪個券種」兩個欄位，券的內容直接帶券種的。
// 建立後不能改（要改請下架後新增）。「同券種已有上架規則」的提示用頁面已載入的規則列表先算，
// 後端用部分唯一索引做最後一道（撞到回 409，訊息顯示在這裡）。
const props = defineProps({
  // 只傳啟用中的券種
  couponTypes: {
    type: Array,
    required: true,
  },
  rules: {
    type: Array,
    default: () => [],
  },
  isSaving: {
    type: Boolean,
    default: false,
  },
  errorMessage: {
    type: String,
    default: '',
  },
})

const emit = defineEmits(['submit', 'close'])

const LISTING_OPTIONS = Object.freeze([
  { value: true, label: '直接上架' },
  { value: false, label: '先不上架' },
])

const form = reactive(createEmptyRedemptionRuleForm())
const localError = ref('')
const isTypeSelectOpen = ref(false)

const selectedType = computed(() => props.couponTypes.find((type) => type.id === form.couponTypeId) || null)
const preview = computed(() => formatRedemptionPreview(form.points, selectedType.value))
const activeRule = computed(() =>
  selectedType.value ? findActiveRuleForCouponType(props.rules, selectedType.value.id) : null,
)
const warning = computed(() => getActiveRuleWarning(activeRule.value, form.isActive))
const shownError = computed(() => localError.value || props.errorMessage)

const selectCouponType = (id) => {
  form.couponTypeId = id
  isTypeSelectOpen.value = false
}

const submit = () => {
  if (props.isSaving) return
  localError.value = validateRedemptionRuleForm(form)
  if (localError.value) return
  emit('submit', buildRedemptionRulePayload(form))
}
</script>

<template>
  <div class="coupon-modal-backdrop" @click.self="!isSaving && $emit('close')">
    <form
      class="coupon-dialog"
      role="dialog"
      aria-modal="true"
      aria-labelledby="redemption-rule-form-title"
      novalidate
      @submit.prevent="submit"
    >
      <div class="coupon-dialog__heading">
        <h2 id="redemption-rule-form-title">新增兌換規則</h2>
        <IconButton variant="soft-close" aria-label="關閉" :disabled="isSaving" @click="$emit('close')" />
      </div>

      <div class="coupon-field-row">
        <label class="coupon-field">
          <span>需要點數（{{ REDEMPTION_POINT_LIMITS.MIN }}–{{ REDEMPTION_POINT_LIMITS.MAX }}）</span>
          <input
            v-model="form.points"
            type="number"
            inputmode="numeric"
            :min="REDEMPTION_POINT_LIMITS.MIN"
            :max="REDEMPTION_POINT_LIMITS.MAX"
            step="1"
            placeholder="8"
          />
        </label>
        <div class="coupon-field" role="group" aria-labelledby="redemption-listing-label">
          <span id="redemption-listing-label">建立後</span>
          <div class="coupon-segment">
            <button
              v-for="option in LISTING_OPTIONS"
              :key="option.label"
              type="button"
              :class="{ 'is-active': form.isActive === option.value }"
              :aria-pressed="form.isActive === option.value"
              @click="form.isActive = option.value"
            >
              {{ option.label }}
            </button>
          </div>
        </div>
      </div>

      <div class="coupon-field">
        <span>換成券種（只列啟用中的）</span>
        <CustomSelect
          :label="formatCouponTypeOptionLabel(selectedType) || (couponTypes.length ? '請選擇券種' : '沒有啟用中的券種')"
          :open="isTypeSelectOpen"
          :disabled="!couponTypes.length"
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

      <dl v-if="selectedType" class="redemption-kvs">
        <dt>券的內容</dt>
        <dd>{{ formatCouponDiscount(selectedType) }}．{{ formatCouponCondition(selectedType.minAmount) }}</dd>
        <dt>有效期限</dt>
        <dd>兌換後 {{ selectedType.validDays }} 天</dd>
      </dl>

      <div class="coupon-preview" aria-live="polite">
        <template v-if="preview">顧客在集點卡看到：<b>{{ preview }}</b></template>
        <template v-else>填好點數、選好券種後，這裡會顯示顧客在集點卡看到的文字。</template>
      </div>

      <p v-if="warning" class="redemption-warning" role="status">{{ warning }}</p>

      <p class="coupon-note">
        建立後點數與券種都不能改（和券種一樣），要改請下架後新增一條；已兌換出去的券不受影響。集點卡固定 8 格，點數可以設超過 8。
      </p>

      <MessageBlock v-if="shownError" tone="error">{{ shownError }}</MessageBlock>

      <div class="coupon-dialog__actions">
        <AppButton pill :disabled="isSaving" @click="$emit('close')">取消</AppButton>
        <AppButton pill type="submit" variant="primary" :disabled="isSaving || !couponTypes.length" :aria-busy="isSaving">
          {{ isSaving ? '建立中...' : '建立' }}
        </AppButton>
      </div>
    </form>
  </div>
</template>

<style scoped lang="scss" src="../styles/coupon-dialog.scss"></style>
<style scoped lang="scss">
.redemption-kvs {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  gap: 6px 14px;
  margin: 0;
  color: #2b1720;
  font-size: 0.9rem;
}

.redemption-kvs dt {
  color: #7b5a69;
  font-weight: 700;
}

.redemption-kvs dd {
  margin: 0;
  font-weight: 650;
  overflow-wrap: anywhere;
}

// 同券種已有上架規則的提示（琥珀色，和錯誤的紅色分開：先不上架時仍可建立）
.redemption-warning {
  margin: 0;
  border: 1px solid #edcd9c;
  border-radius: 8px;
  background: #fff7eb;
  color: #955916;
  font-size: 0.9rem;
  font-weight: 650;
  line-height: 1.5;
  padding: 10px 12px;
}
</style>
