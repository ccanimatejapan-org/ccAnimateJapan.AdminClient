<script setup>
import { computed, reactive, ref } from 'vue'
import AppButton from '@/shared/components/AppButton.vue'
import IconButton from '@/shared/components/IconButton.vue'
import MessageBlock from '@/shared/components/MessageBlock.vue'
import { adjustCustomerPoints } from '@/modules/customer/api/customerApi'
import { getCustomerDisplayName } from '@/modules/customer/utils/customerFilters'
import {
  POINT_ADJUST_DIRECTION,
  POINT_ADJUST_LIMITS,
  buildPointAdjustPayload,
  getAdjustedBalance,
  getInsufficientPointsMessage,
  parsePointAmount,
  validatePointAdjust,
} from '@/modules/customer/utils/customerPoints'

// 調整點數（畫面 A4-1，顧客詳情的集點卡圖示）。加／扣 1–99 點、原因必填、即時顯示調整後，扣點不能扣到負數。
// 後端在點數鎖裡會再算一次餘額（兩個管理員同時扣、或顧客同時在前台兌換都不會扣成負數），所以這裡的檢查只是提早提示。
const props = defineProps({
  // 顧客的 profile（{ id, name, displayName }）
  customer: {
    type: Object,
    required: true,
  },
  balance: {
    type: Number,
    default: 0,
  },
})

const emit = defineEmits(['close', 'adjusted'])

const DIRECTION_OPTIONS = [
  { value: POINT_ADJUST_DIRECTION.ADD, label: '＋ 加點' },
  { value: POINT_ADJUST_DIRECTION.DEDUCT, label: '− 扣點' },
]

const form = reactive({
  direction: POINT_ADJUST_DIRECTION.ADD,
  amount: '',
  note: '',
})
const isSubmitting = ref(false)
const errorMessage = ref('')

const adjustedBalance = computed(() => getAdjustedBalance(props.balance, form.direction, form.amount))
const noteLength = computed(() => [...form.note.trim()].length)
// 扣超過目前點數：按鈕直接鎖住並顯示原因（其他錯誤按下去才提示）
const overDeductMessage = computed(() => {
  const amount = parsePointAmount(form.amount)
  return form.direction === POINT_ADJUST_DIRECTION.DEDUCT && amount !== null && amount > props.balance
    ? getInsufficientPointsMessage(props.balance)
    : ''
})
const shownError = computed(() => overDeductMessage.value || errorMessage.value)

const selectDirection = (value) => {
  form.direction = value
  errorMessage.value = ''
}

const submit = async () => {
  if (isSubmitting.value || overDeductMessage.value) return
  errorMessage.value = validatePointAdjust({ balance: props.balance, ...form })
  if (errorMessage.value) return

  isSubmitting.value = true
  try {
    const payload = buildPointAdjustPayload(form)
    const result = await adjustCustomerPoints(props.customer.id, payload)
    const verb = payload.delta > 0 ? '加' : '扣'
    emit('adjusted', {
      result,
      message: `已${verb} ${Math.abs(payload.delta)} 點，目前 ${result?.balance ?? '—'} 點。`,
    })
  } catch (err) {
    errorMessage.value = err?.message || '調整點數失敗，點數沒有變動。'
  } finally {
    isSubmitting.value = false
  }
}
</script>

<template>
  <!-- 送出中不能關（關了也不會中斷請求，只會看不到結果） -->
  <div class="coupon-modal-backdrop" @click.self="!isSubmitting && $emit('close')">
    <form
      class="coupon-dialog"
      role="dialog"
      aria-modal="true"
      aria-labelledby="point-adjust-title"
      novalidate
      @submit.prevent="submit"
    >
      <div class="coupon-dialog__heading">
        <div>
          <h2 id="point-adjust-title">調整點數</h2>
          <p class="point-adjust__who">{{ getCustomerDisplayName(customer) }}．Customer #{{ customer.id }}</p>
        </div>
        <IconButton variant="soft-close" aria-label="關閉" :disabled="isSubmitting" @click="$emit('close')" />
      </div>

      <div class="coupon-field-row">
        <div class="point-adjust__figure">
          <span>目前點數</span>
          <b>{{ balance }} 點</b>
        </div>
        <div class="point-adjust__figure" aria-live="polite">
          <span>調整後</span>
          <b :class="{ 'is-negative': adjustedBalance !== null && adjustedBalance < 0 }">
            {{ adjustedBalance === null ? '—' : `${adjustedBalance} 點` }}
          </b>
        </div>
      </div>

      <div class="coupon-field-row">
        <div class="coupon-field" role="group" aria-labelledby="point-adjust-direction-label">
          <span id="point-adjust-direction-label">加或扣</span>
          <div class="coupon-segment">
            <button
              v-for="option in DIRECTION_OPTIONS"
              :key="option.value"
              type="button"
              :class="{ 'is-active': form.direction === option.value }"
              :aria-pressed="form.direction === option.value"
              @click="selectDirection(option.value)"
            >
              {{ option.label }}
            </button>
          </div>
        </div>
        <label class="coupon-field">
          <span>點數（1–{{ POINT_ADJUST_LIMITS.MAX_AMOUNT }}）</span>
          <input
            v-model="form.amount"
            type="number"
            inputmode="numeric"
            min="1"
            :max="POINT_ADJUST_LIMITS.MAX_AMOUNT"
            step="1"
            placeholder="1"
          />
        </label>
      </div>

      <label class="coupon-field">
        <span>原因（必填，會記在點數紀錄）</span>
        <textarea v-model="form.note" rows="2" placeholder="例如：活動延期補償、重複發點更正" />
        <span class="coupon-field__hint" :class="{ 'is-over': noteLength > POINT_ADJUST_LIMITS.NOTE_MAX_LENGTH }">
          {{ noteLength }} / {{ POINT_ADJUST_LIMITS.NOTE_MAX_LENGTH }} 字
        </span>
      </label>

      <p class="coupon-note">選「扣點」時最多扣到 0：目前 {{ balance }} 點，最多扣 {{ Math.max(balance, 0) }} 點。</p>

      <MessageBlock v-if="shownError" tone="error" role="alert">{{ shownError }}</MessageBlock>

      <div class="coupon-dialog__actions">
        <AppButton pill :disabled="isSubmitting" @click="$emit('close')">取消</AppButton>
        <AppButton
          pill
          type="submit"
          variant="primary"
          icon="stampCard"
          :disabled="isSubmitting || Boolean(overDeductMessage)"
          :aria-busy="isSubmitting"
        >
          {{ isSubmitting ? '調整中...' : '確認調整' }}
        </AppButton>
      </div>
    </form>
  </div>
</template>

<!-- 和顧客詳情的「發券」同一套對話框外觀（優惠券與點數的莓紅） -->
<style scoped lang="scss" src="../../coupon/styles/coupon-dialog.scss"></style>
<style scoped lang="scss">
.point-adjust__who {
  margin: 4px 0 0;
  color: #7b5a69;
  font-size: 0.86rem;
  font-weight: 700;
}

.point-adjust__figure {
  display: grid;
  gap: 4px;
  border: 1px solid #f0dde6;
  border-radius: 12px;
  background: #fbf1f5;
  padding: 10px 14px;
}

.point-adjust__figure span {
  color: #5e1f3c;
  font-size: 0.84rem;
  font-weight: 700;
}

.point-adjust__figure b {
  color: #2b1720;
  font-size: 1.35rem;
  font-weight: 900;
}

.point-adjust__figure b.is-negative {
  color: #9d2b2f;
}
</style>
