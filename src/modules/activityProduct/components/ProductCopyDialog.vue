<script setup>
import { nextTick, onMounted, ref } from 'vue'
import AppButton from '@/shared/components/AppButton.vue'
import FormField from '@/shared/components/FormField.vue'
import IconButton from '@/shared/components/IconButton.vue'
import MessageBlock from '@/shared/components/MessageBlock.vue'
import { MAX_STOCK_QUANTITY } from '@/shared/constants/productLimits'

defineProps({
  product: {
    type: Object,
    default: null,
  },
  isCopying: {
    type: Boolean,
    default: false,
  },
  errorMessage: {
    type: String,
    default: '',
  },
})

const emit = defineEmits(['close', 'confirm'])

// 每次開啟（父層 v-if 掛載）都是空白，由使用者輸入副本的初始庫存。
const amount = ref('')
const amountInput = ref(null)

onMounted(async () => {
  await nextTick()
  amountInput.value?.focus()
})

const submit = () => {
  emit('confirm', amount.value)
}
</script>

<template>
  <div class="modal-backdrop">
    <section
      class="copy-dialog"
      role="dialog"
      aria-modal="true"
      aria-labelledby="product-copy-dialog-title"
    >
      <div class="dialog-heading">
        <div>
          <h2 id="product-copy-dialog-title">複製商品</h2>
        </div>
        <IconButton variant="soft-close" aria-label="關閉" :disabled="isCopying" @click="$emit('close')" />
      </div>

      <form class="copy-dialog-form" novalidate @submit.prevent="submit">
        <p class="copy-dialog-copy">
          將複製「{{ product?.name || `#${product?.id || ''}` }}」，請輸入副本的初始庫存數量。
        </p>

        <FormField label="商品數量" soft>
          <input
            ref="amountInput"
            v-model.number="amount"
            min="1"
            :max="MAX_STOCK_QUANTITY"
            step="1"
            type="number"
            placeholder="請輸入數量（至少 1）"
            :disabled="isCopying"
          />
        </FormField>

        <MessageBlock v-if="errorMessage" role="alert">{{ errorMessage }}</MessageBlock>

        <div class="dialog-actions">
          <AppButton pill :disabled="isCopying" @click="$emit('close')">取消</AppButton>
          <AppButton variant="primary" pill elevated type="submit" :disabled="isCopying">
            {{ isCopying ? '複製中...' : '複製' }}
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
  z-index: 30;
  display: grid;
  place-items: center;
  background: rgb(19 32 28 / 46%);
  padding: 24px;
}

.copy-dialog {
  display: grid;
  align-content: start;
  width: min(100%, 460px);
  overflow: hidden;
  gap: 20px;
  border: 1px solid #d8e6de;
  border-radius: 18px;
  background:
    linear-gradient(135deg, rgb(255 255 255 / 96%), rgb(243 249 246 / 98%)),
    #ffffff;
  box-shadow: 0 26px 76px rgb(39 120 103 / 18%);
  padding: 28px;
}

.dialog-heading {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 14px;
  border-bottom: 1px solid #e3eee8;
  padding-bottom: 16px;
}

.dialog-heading h2 {
  margin: 0;
  color: #13201c;
  font-size: 1.45rem;
  line-height: 1.25;
}

.copy-dialog-copy {
  margin: 0;
  background: #f8fcfa;
  color: #3d3832;
  line-height: 1.65;
  padding: 14px 16px;
}

.copy-dialog-form {
  display: grid;
  gap: 16px;
}

.dialog-actions {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}

:deep(.form-field input),
:deep(.form-field select),
:deep(.form-field textarea) {
  border-color: #d8e6de;
  background: #f8fcfa;
}

:deep(.form-field input:focus),
:deep(.form-field select:focus),
:deep(.form-field textarea:focus) {
  border-color: #277867;
  box-shadow: 0 0 0 3px rgb(39 120 103 / 15%);
}

:deep(.icon-button) {
  border-color: #d8e6de;
  background: #f8fcfa;
  color: #1f6154;
}

:deep(.icon-button:hover:not(:disabled)) {
  border-color: #277867;
  color: #1f6154;
}

:deep(.app-button--primary) {
  background: #277867;
}

:deep(.app-button--primary:hover:not(:disabled)) {
  background: #1f6154;
}

:deep(.app-button--pill.app-button--ghost) {
  border-color: #d8e6de;
  background: #f8fcfa;
  color: #1f6154;
}

:deep(.app-button--pill.app-button--ghost:hover:not(:disabled)) {
  border-color: #277867;
  background: #f0faf4;
  color: #1f6154;
}

@media (max-width: 560px) {
  .copy-dialog {
    padding: 18px;
  }

  .dialog-actions {
    align-items: stretch;
    flex-direction: column;
  }
}
</style>
