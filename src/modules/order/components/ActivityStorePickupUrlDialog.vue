<script setup>
import { ref, watch } from 'vue'
import AppButton from '@/shared/components/AppButton.vue'
import IconButton from '@/shared/components/IconButton.vue'
import { isValidStorePickupUrl } from '@/modules/order/utils/orderDisplay'

// 設定 / 修改 / 清除活動的 7-11 賣貨便賣場連結；留空儲存即為清除。
// 只負責輸入與驗證，實際呼叫 API 由頁面處理（save 事件帶出已 trim 的網址字串）。
const STORE_PICKUP_URL_ERROR = '請輸入有效的 http:// 或 https:// 賣貨便網址'

const props = defineProps({
  activityName: {
    type: String,
    default: '',
  },
  initialStorePickupUrl: {
    type: String,
    default: '',
  },
  isSubmitting: {
    type: Boolean,
    default: false,
  },
  errorMessage: {
    type: String,
    default: '',
  },
})

const emit = defineEmits(['close', 'save'])

const storePickupUrlInput = ref(props.initialStorePickupUrl || '')
const validationError = ref('')

watch(storePickupUrlInput, (value) => {
  if (validationError.value && isValidStorePickupUrl(value)) {
    validationError.value = ''
  }
})

const validate = () => {
  const isValid = isValidStorePickupUrl(storePickupUrlInput.value)
  validationError.value = isValid ? '' : STORE_PICKUP_URL_ERROR
  return isValid
}

const save = () => {
  if (props.isSubmitting || !validate()) return
  emit('save', String(storePickupUrlInput.value || '').trim())
}

const close = () => {
  if (props.isSubmitting) return
  emit('close')
}
</script>

<template>
  <div class="modal-backdrop" @keydown.esc="close">
    <section
      class="store-pickup-dialog"
      role="dialog"
      aria-modal="true"
      aria-labelledby="store-pickup-dialog-title"
    >
      <div class="dialog-heading">
        <div>
          <h2 id="store-pickup-dialog-title">7-11 賣貨便賣場連結</h2>
          <p class="dialog-subtitle">{{ activityName || '（未命名活動）' }}</p>
        </div>
        <IconButton variant="soft-close" aria-label="關閉" :disabled="isSubmitting" @click="close">×</IconButton>
      </div>

      <form class="store-pickup-form" novalidate @submit.prevent="save">
        <label for="activity-store-pickup-url">賣場連結</label>
        <input
          id="activity-store-pickup-url"
          v-model.trim="storePickupUrlInput"
          type="url"
          inputmode="url"
          autocomplete="off"
          placeholder="https://myship.7-11.com.tw/general/detail/..."
          :disabled="isSubmitting"
          :aria-invalid="Boolean(validationError)"
          :aria-describedby="validationError ? 'activity-store-pickup-url-error' : 'activity-store-pickup-url-note'"
          @blur="validate"
        />
        <p
          v-if="validationError"
          id="activity-store-pickup-url-error"
          class="store-pickup-form__error"
          role="alert"
        >
          {{ validationError }}
        </p>
        <p id="activity-store-pickup-url-note" class="store-pickup-form__note">
          當訂單進入「已聯絡顧客出貨事項」且配送方式為 7-11 賣貨便時，LINE 到貨通知卡片會附上此賣場按鈕。留空並儲存即可清除連結。
        </p>

        <p v-if="errorMessage" class="store-pickup-form__api-error" role="alert">{{ errorMessage }}</p>

        <div class="dialog-actions">
          <AppButton pill :disabled="isSubmitting" @click="close">取消</AppButton>
          <AppButton type="submit" variant="primary" pill :disabled="isSubmitting">
            {{ isSubmitting ? '儲存中...' : '儲存連結' }}
          </AppButton>
        </div>
      </form>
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

.store-pickup-dialog {
  display: grid;
  align-content: start;
  width: min(100%, 520px);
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

.dialog-subtitle {
  margin: 6px 0 0;
  color: #8a5b24;
  font-size: 0.92rem;
  font-weight: 700;
  overflow-wrap: anywhere;
}

.store-pickup-form {
  display: grid;
  gap: 8px;
}

.store-pickup-form label {
  color: #59665f;
  font-size: 0.86rem;
  font-weight: 800;
}

.store-pickup-form input {
  width: 100%;
  min-height: 44px;
  border: 1px solid #eaded2;
  border-radius: 10px;
  background: #ffffff;
  color: #25352f;
  font: inherit;
  padding: 0 12px;
}

.store-pickup-form input:focus {
  border-color: #c48445;
  outline: 3px solid rgb(196 132 69 / 18%);
}

.store-pickup-form input[aria-invalid='true'] {
  border-color: #c4553f;
}

.store-pickup-form input:disabled {
  background: #f7f1ea;
  color: #8d8178;
  cursor: not-allowed;
}

.store-pickup-form__error {
  margin: 0;
  color: #b23b2a;
  font-size: 0.84rem;
  font-weight: 700;
}

.store-pickup-form__note {
  margin: 0;
  color: #7a6d63;
  font-size: 0.82rem;
  line-height: 1.6;
}

.store-pickup-form__api-error {
  margin: 4px 0 0;
  border: 1px solid #f0c9c0;
  border-radius: 10px;
  background: #fff4f1;
  color: #b23b2a;
  font-size: 0.88rem;
  font-weight: 700;
  padding: 10px 12px;
}

.dialog-actions {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
  margin-top: 12px;
}

@media (max-width: 560px) {
  .store-pickup-dialog {
    padding: 18px;
  }

  .dialog-actions {
    align-items: stretch;
    flex-direction: column;
  }
}
</style>
