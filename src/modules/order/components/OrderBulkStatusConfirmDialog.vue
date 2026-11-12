<script setup>
import { computed, ref, watch } from 'vue'
import AppButton from '@/shared/components/AppButton.vue'
import IconButton from '@/shared/components/IconButton.vue'
import { getOrderStatusLabel } from '@/modules/order/utils/orderStatuses'
import { isValidStorePickupUrl } from '@/modules/order/utils/orderDisplay'

// 批次改為「預購已完成」時可一併設定活動的 7-11 賣貨便賣場連結（選填）。
const ORDER_STATUS_PREORDER_COMPLETED = 4
const STORE_PICKUP_URL_ERROR = '請輸入有效的 http:// 或 https:// 賣貨便網址'

const props = defineProps({
  activityName: {
    type: String,
    default: '',
  },
  orderStatus: {
    type: Number,
    default: 0,
  },
  sourceOrderStatus: {
    type: Number,
    default: null,
  },
  isSubmitting: {
    type: Boolean,
    default: false,
  },
  initialStorePickupUrl: {
    type: String,
    default: '',
  },
})

const emit = defineEmits(['close', 'confirm'])

const showsStorePickupUrl = computed(() => props.orderStatus === ORDER_STATUS_PREORDER_COMPLETED)
const storePickupUrlInput = ref(props.initialStorePickupUrl || '')
const storePickupUrlError = ref('')

// 只在欄位失焦或按下確認時才提示錯誤；使用者改成有效值（或清空）後立即移除提示。
watch(storePickupUrlInput, (value) => {
  if (storePickupUrlError.value && isValidStorePickupUrl(value)) {
    storePickupUrlError.value = ''
  }
})

const validateStorePickupUrl = () => {
  const isValid = isValidStorePickupUrl(storePickupUrlInput.value)
  storePickupUrlError.value = isValid ? '' : STORE_PICKUP_URL_ERROR
  return isValid
}

const confirm = () => {
  if (!showsStorePickupUrl.value) {
    emit('confirm', {})
    return
  }
  if (!validateStorePickupUrl()) return
  emit('confirm', { storePickupUrl: storePickupUrlInput.value })
}

const statusLabel = computed(() => getOrderStatusLabel(props.orderStatus))
const sourceLabel = computed(() =>
  props.sourceOrderStatus !== null && props.sourceOrderStatus !== undefined
    ? getOrderStatusLabel(props.sourceOrderStatus)
    : null,
)
</script>

<template>
  <div class="modal-backdrop">
    <section class="bulk-status-dialog" role="dialog" aria-modal="true">
      <div class="dialog-heading">
        <div>
          <h2>批次更新訂單狀態</h2>
        </div>
        <IconButton variant="soft-close" aria-label="關閉" @click="$emit('close')">×</IconButton>
      </div>

      <p class="bulk-dialog-copy">
        將活動「{{ activityName || '（未命名活動）' }}」下
        <template v-if="sourceLabel">目前狀態為 <strong>「{{ sourceLabel }}」</strong> 的訂單</template>
        <template v-else>所有訂單（不含已取消）</template>
        的訂單狀態改為
        <strong>「{{ statusLabel }}」</strong>？此操作無法自動還原。
      </p>

      <div v-if="showsStorePickupUrl" class="store-pickup-field">
        <label for="bulk-store-pickup-url">7-11 賣貨便賣場連結（選填）</label>
        <input
          id="bulk-store-pickup-url"
          v-model.trim="storePickupUrlInput"
          type="url"
          inputmode="url"
          autocomplete="off"
          placeholder="https://myship.7-11.com.tw/general/detail/..."
          :disabled="isSubmitting"
          :aria-invalid="Boolean(storePickupUrlError)"
          :aria-describedby="storePickupUrlError ? 'bulk-store-pickup-url-error' : 'bulk-store-pickup-url-note'"
          @blur="validateStorePickupUrl"
          @keydown.enter.prevent="confirm"
        />
        <p v-if="storePickupUrlError" id="bulk-store-pickup-url-error" class="store-pickup-field__error" role="alert">
          {{ storePickupUrlError }}
        </p>
        <p id="bulk-store-pickup-url-note" class="store-pickup-field__note">
          可現在填寫或先留空，之後仍可於「預購已完成」或「商品已入庫」分頁補填或修改。當訂單進入「已聯絡顧客出貨事項」且配送方式為 7-11 賣貨便時，LINE 到貨通知卡片會附上此賣場按鈕。
        </p>
      </div>

      <div class="dialog-actions">
        <AppButton pill :disabled="isSubmitting" @click="$emit('close')">取消</AppButton>
        <AppButton variant="primary" pill :disabled="isSubmitting" @click="confirm">
          {{ isSubmitting ? '更新中...' : `確認改為「${statusLabel}」` }}
        </AppButton>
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

.bulk-status-dialog {
  display: grid;
  align-content: start;
  width: min(100%, 480px);
  gap: 20px;
  border: 1px solid #eaded2;
  border-radius: 18px;
  background:
    linear-gradient(135deg, rgb(255 255 255 / 96%), rgb(255 250 244 / 98%)),
    #ffffff;
  box-shadow: 0 26px 76px rgb(114 74 56 / 22%);
  padding: 28px;
}

.dialog-heading {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 14px;
  border-bottom: 1px solid #f0e5dc;
  padding-bottom: 16px;
}

.dialog-heading h2 {
  margin: 0;
  color: #13201c;
  font-size: 1.45rem;
  line-height: 1.25;
}

.bulk-dialog-copy {
  margin: 0;
  border-radius: 10px;
  background: #fffdf9;
  color: #3d3832;
  line-height: 1.65;
  padding: 14px 16px;
}

.bulk-dialog-copy strong {
  color: #8a5b24;
}

.store-pickup-field {
  display: grid;
  gap: 8px;
}

.store-pickup-field label {
  color: #59665f;
  font-size: 0.86rem;
  font-weight: 800;
}

.store-pickup-field input {
  width: 100%;
  min-height: 44px;
  border: 1px solid #eaded2;
  border-radius: 10px;
  background: #ffffff;
  color: #25352f;
  font: inherit;
  padding: 0 12px;
}

.store-pickup-field input:focus {
  border-color: #c48445;
  outline: 3px solid rgb(196 132 69 / 18%);
}

.store-pickup-field input[aria-invalid='true'] {
  border-color: #c4553f;
}

.store-pickup-field input:disabled {
  background: #f7f1ea;
  color: #8d8178;
  cursor: not-allowed;
}

.store-pickup-field__error {
  margin: 0;
  color: #b23b2a;
  font-size: 0.84rem;
  font-weight: 700;
}

.store-pickup-field__note {
  margin: 0;
  color: #7a6d63;
  font-size: 0.82rem;
  line-height: 1.6;
}

.dialog-actions {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}

@media (max-width: 560px) {
  .bulk-status-dialog {
    padding: 18px;
  }

  .dialog-actions {
    align-items: stretch;
    flex-direction: column;
  }
}
</style>
