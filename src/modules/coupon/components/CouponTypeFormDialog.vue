<script setup>
import { computed, reactive, ref } from 'vue'
import AppButton from '@/shared/components/AppButton.vue'
import IconButton from '@/shared/components/IconButton.vue'
import MessageBlock from '@/shared/components/MessageBlock.vue'
import { DISCOUNT_TYPE, DISCOUNT_TYPE_OPTIONS } from '@/shared/constants/couponTypes'
import { formatCouponSummary } from '@/modules/coupon/utils/couponDisplay'
import {
  COUPON_LIMITS,
  buildCouponTypePayload,
  createEmptyCouponTypeForm,
  toPreviewCouponType,
  validateCouponTypeForm,
  validateCouponTypeName,
} from '@/modules/coupon/utils/couponForm'

// 新增券種（畫面 A2）或改名。建立後折扣、門檻、天數、上限都不能改，所以改名時只有名稱可以編輯，
// 其他內容唯讀顯示。檢查規則鏡像後端 CouponRules（後端是最後一道）。
const props = defineProps({
  // 有值＝改名模式
  couponType: {
    type: Object,
    default: null,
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

const isRename = computed(() => Boolean(props.couponType))
const form = reactive(isRename.value ? { ...createEmptyCouponTypeForm(), name: props.couponType.name } : createEmptyCouponTypeForm())
const localError = ref('')

const isPercent = computed(() => Number(form.discountType) === DISCOUNT_TYPE.PERCENT)
const preview = computed(() => (isRename.value ? props.couponType : toPreviewCouponType(form)))
const validDaysText = computed(() => preview.value?.validDays)
const shownError = computed(() => localError.value || props.errorMessage)

const selectDiscountType = (value) => {
  form.discountType = value
  // 換折扣方式時數值意義不同（元 vs %），清掉避免誤送
  form.value = ''
  form.maxDiscount = ''
}

const submit = () => {
  if (props.isSaving) return
  localError.value = isRename.value ? validateCouponTypeName(form.name) : validateCouponTypeForm(form)
  if (localError.value) return
  emit('submit', isRename.value ? { name: form.name.trim() } : buildCouponTypePayload(form))
}
</script>

<template>
  <div class="coupon-modal-backdrop" @click.self="$emit('close')">
    <form
      class="coupon-dialog"
      role="dialog"
      aria-modal="true"
      aria-labelledby="coupon-type-form-title"
      novalidate
      @submit.prevent="submit"
    >
      <div class="coupon-dialog__heading">
        <h2 id="coupon-type-form-title">{{ isRename ? '修改券種名稱' : '新增券種' }}</h2>
        <IconButton variant="soft-close" aria-label="關閉" @click="$emit('close')" />
      </div>

      <label class="coupon-field">
        <span>名稱（最多 {{ COUPON_LIMITS.NAME_MAX_LENGTH }} 字）</span>
        <input v-model="form.name" type="text" placeholder="例如：新會員 100 元券" />
      </label>

      <template v-if="!isRename">
        <div class="coupon-field-row">
          <div class="coupon-field" role="group" aria-labelledby="coupon-discount-type-label">
            <span id="coupon-discount-type-label">折扣方式</span>
            <div class="coupon-segment">
              <button
                v-for="option in DISCOUNT_TYPE_OPTIONS"
                :key="option.value"
                type="button"
                :class="{ 'is-active': Number(form.discountType) === option.value }"
                :aria-pressed="Number(form.discountType) === option.value"
                @click="selectDiscountType(option.value)"
              >
                {{ option.label }}
              </button>
            </div>
          </div>
          <label class="coupon-field">
            <span>發出後幾天有效</span>
            <input v-model="form.validDays" type="number" inputmode="numeric" min="1" :max="COUPON_LIMITS.MAX_VALID_DAYS" step="1" placeholder="30" />
          </label>
        </div>

        <div class="coupon-field-row">
          <label class="coupon-field">
            <span>{{ isPercent ? '折掉幾 %（95 折請填 5）' : '折扣金額（元）' }}</span>
            <input
              v-model="form.value"
              type="number"
              inputmode="numeric"
              min="1"
              :max="isPercent ? COUPON_LIMITS.MAX_PERCENT : COUPON_LIMITS.MAX_FIXED_AMOUNT"
              step="1"
              :placeholder="isPercent ? '5' : '100'"
            />
          </label>
          <label class="coupon-field">
            <span>使用門檻（活動商品小計，選填）</span>
            <input v-model="form.minAmount" type="number" inputmode="numeric" min="0" :max="COUPON_LIMITS.MAX_MIN_AMOUNT" step="1" placeholder="不填＝無門檻" />
          </label>
        </div>

        <label v-if="isPercent" class="coupon-field">
          <span>最多折多少元（選填）</span>
          <input v-model="form.maxDiscount" type="number" inputmode="numeric" min="1" :max="COUPON_LIMITS.MAX_DISCOUNT_LIMIT" step="1" placeholder="不填＝不限" />
        </label>
      </template>

      <div class="coupon-preview" aria-live="polite">
        <template v-if="preview">
          顧客會看到：<b>{{ formatCouponSummary(preview) }}</b>．發出後 {{ validDaysText }} 天內有效
        </template>
        <template v-else>填好折扣與天數後，這裡會顯示顧客看到的文字。</template>
      </div>

      <p class="coupon-note">
        <template v-if="isRename">券種發出後不能改折扣、門檻、天數，只能改名稱或停用；要改數值請停用後新增一個。</template>
        <template v-else>建立後折扣、門檻、天數、上限都不能改，只能改名稱或停用。</template>
      </p>

      <MessageBlock v-if="shownError" tone="error">{{ shownError }}</MessageBlock>

      <div class="coupon-dialog__actions">
        <AppButton pill :disabled="isSaving" @click="$emit('close')">取消</AppButton>
        <AppButton pill type="submit" variant="primary" :disabled="isSaving" :aria-busy="isSaving">
          {{ isSaving ? '儲存中...' : isRename ? '儲存' : '建立' }}
        </AppButton>
      </div>
    </form>
  </div>
</template>

<style scoped lang="scss" src="../styles/coupon-dialog.scss"></style>
