<script setup>
import { computed, ref } from 'vue'
import CustomSelect from '@/shared/components/CustomSelect.vue'
import RichHtmlEditor from '@/shared/components/RichHtmlEditor.vue'
import AppButton from '@/shared/components/AppButton.vue'
import FormField from '@/shared/components/FormField.vue'
import IconButton from '@/shared/components/IconButton.vue'
import MessageBlock from '@/shared/components/MessageBlock.vue'
import ProductImagePicker from './ProductImagePicker.vue'
import { toNumber } from '@/modules/activityProduct/utils/productMapper'
import { MAX_JAPAN_COST, MAX_PRICE, MAX_RATE, MAX_STOCK_QUANTITY } from '@/shared/constants/productLimits'
import { formatCodeOptionLabel } from '@/shared/utils/systemCodeOptions'

const props = defineProps({
  form: {
    type: Object,
    required: true,
  },
  editingProductId: {
    type: [Number, String],
    default: null,
  },
  isSaving: {
    type: Boolean,
    default: false,
  },
  isDeleting: {
    type: Boolean,
    default: false,
  },
  errorMessage: {
    type: String,
    default: '',
  },
  productTypeErrorMessage: {
    type: String,
    default: '',
  },
  // 頁面傳進來的是「可選」清單：啟用中的 + 編輯中商品原本的類型（可能已停用）
  productTypes: {
    type: Array,
    default: () => [],
  },
  isLoadingProductTypes: {
    type: Boolean,
    default: false,
  },
  canSubmit: {
    type: Boolean,
    default: true,
  },
  productImages: {
    type: Array,
    default: () => [],
  },
  remainingImageSlots: {
    type: Number,
    default: 5,
  },
  imageLimit: {
    type: Number,
    default: 5,
  },
  isSpotActivity: {
    type: Boolean,
    default: false,
  },
  isPreOrderActivity: {
    type: Boolean,
    default: false,
  },
})

defineEmits(['close', 'submit', 'delete', 'image-change', 'remove-existing-image', 'remove-new-image'])

const isProductTypeSelectOpen = ref(false)

const productTypeSelectLabel = computed(() => {
  if (props.isLoadingProductTypes) return '載入商品類型中...'

  const selectedProductType = props.productTypes.find(
    (productType) => Number(productType.id) === Number(props.form.productTypeId),
  )

  return selectedProductType
    ? formatCodeOptionLabel(selectedProductType)
    : props.productTypes.length ? '請選擇商品類型' : '目前沒有可用的商品類型'
})

const toggleProductTypeSelect = () => {
  if (props.isLoadingProductTypes || !props.productTypes.length) return

  isProductTypeSelectOpen.value = !isProductTypeSelectOpen.value
}

const selectProductType = (productTypeId) => {
  props.form.productTypeId = Number(productTypeId)
  isProductTypeSelectOpen.value = false
}

// 售價(price) 與 售價匯率(saleRate) 以 成本(japanCost) 為橋樑雙向連動。
// 只在使用者實際輸入時觸發，回寫的是「另一個」欄位，避免迴圈與輸入抖動。
const onJapanCostInput = (event) => {
  props.form.price = Math.round(toNumber(event.target.value) * toNumber(props.form.saleRate))
}

const onSaleRateInput = (event) => {
  props.form.price = Math.round(toNumber(props.form.japanCost) * toNumber(event.target.value))
}

const onPriceInput = (event) => {
  const japanCost = toNumber(props.form.japanCost)
  if (japanCost <= 0) return

  props.form.saleRate = Number((toNumber(event.target.value) / japanCost).toFixed(4))
}
</script>

<template>
  <div class="modal-backdrop">
    <form class="product-dialog" novalidate @submit.prevent="$emit('submit')">
      <div class="dialog-heading">
        <div>
          <h2>{{ editingProductId ? '編輯商品' : '新增商品' }}</h2>
        </div>
        <IconButton variant="soft-close" aria-label="關閉" @click="$emit('close')" />
      </div>

      <div class="product-form-grid">
        <FormField label="商品名稱" full soft>
          <input v-model="form.name" required placeholder="商品名稱" />
        </FormField>
        <FormField label="成本(日)" soft>
          <input v-model.number="form.japanCost" min="0" :max="MAX_JAPAN_COST" type="number" required @input="onJapanCostInput" />
        </FormField>
        <FormField label="成本匯率" soft>
          <input v-model.number="form.rate" min="0" :max="MAX_RATE" step="0.0001" type="number" required />
        </FormField>
        <FormField label="售價匯率" soft>
          <input v-model.number="form.saleRate" min="0" step="0.0001" type="number" required @input="onSaleRateInput" />
        </FormField>
        <FormField label="售價(台)" soft>
          <input v-model.number="form.price" min="0" :max="MAX_PRICE" type="number" required @input="onPriceInput" />
        </FormField>
        <FormField as="div" label="商品類型">
          <CustomSelect
            tone="product"
            :label="productTypeSelectLabel"
            :open="isProductTypeSelectOpen"
            :disabled="isLoadingProductTypes || !productTypes.length"
            @toggle="toggleProductTypeSelect"
          >
            <button
              v-for="productType in productTypes"
              :key="productType.id"
              class="custom-select-option"
              type="button"
              @click="selectProductType(productType.id)"
            >
              {{ formatCodeOptionLabel(productType) }}
            </button>
          </CustomSelect>
        </FormField>
        <FormField v-if="isSpotActivity" label="商品數量" soft>
          <input
            v-model.number="form.amount"
            min="1"
            :max="MAX_STOCK_QUANTITY"
            step="1"
            type="number"
            :readonly="Boolean(editingProductId)"
            :required="!editingProductId"
            :placeholder="editingProductId ? undefined : '請輸入數量（至少 1）'"
          />
          <small v-if="editingProductId" class="stock-help">庫存數量請於庫存管理進行異動。</small>
        </FormField>
        <FormField v-if="isPreOrderActivity" as="div" label="庫存狀態" soft>
          <label class="stock-status-switch">
            <input v-model="form.isOutStock" type="checkbox" />
            <span class="stock-status-switch-track" aria-hidden="true">
              <span class="stock-status-switch-thumb"></span>
            </span>
            <span class="stock-status-switch-text">{{ form.isOutStock ? '缺貨' : '尚有庫存' }}</span>
          </label>
        </FormField>
        <FormField as="div" label="商品圖片（最多 5 張）" full soft>
          <ProductImagePicker
            :images="productImages"
            :remaining-slots="remainingImageSlots"
            :limit="imageLimit"
            :product-name="form.name"
            @change="$emit('image-change', $event)"
            @remove-existing="$emit('remove-existing-image', $event)"
            @remove-new="$emit('remove-new-image', $event)"
          />
        </FormField>
        <FormField as="div" label="商品說明" full soft>
          <RichHtmlEditor v-model="form.info" placeholder="商品說明" />
        </FormField>
      </div>

      <MessageBlock v-if="productTypeErrorMessage">{{ productTypeErrorMessage }}</MessageBlock>
      <MessageBlock v-if="errorMessage">{{ errorMessage }}</MessageBlock>

      <div class="dialog-actions" :class="{ 'dialog-actions--split': editingProductId }">
        <AppButton
          v-if="editingProductId"
          class="product-dialog-delete-button"
          pill
          :disabled="isSaving || isDeleting"
          @click="$emit('delete')"
        >
          {{ isDeleting ? '刪除中...' : '刪除' }}
        </AppButton>
        <div class="dialog-actions-primary">
          <AppButton pill :disabled="isSaving || isDeleting" @click="$emit('close')">取消</AppButton>
          <AppButton variant="primary" pill elevated type="submit" :disabled="isSaving || isDeleting || !canSubmit">
            {{ isSaving ? '儲存中...' : '儲存' }}
          </AppButton>
        </div>
      </div>
    </form>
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

.product-dialog {
  display: grid;
  align-content: start;
  grid-template-rows: auto minmax(0, 1fr) auto auto;
  width: min(100%, 760px);
  height: 80vh;
  max-height: 80vh;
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

.eyebrow {
  margin: 0 0 4px;
  color: #5e786f;
  font-size: 0.78rem;
  font-weight: 700;
  letter-spacing: 0;
  text-transform: uppercase;
}

.product-form-grid {
  display: grid;
  align-content: start;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  min-height: 0;
  overflow: auto;
  padding-right: 4px;
  scrollbar-gutter: stable;
  gap: 16px;
}

.product-form-grid input[readonly] {
  cursor: default;
  color: #4e443d;
}

.stock-help {
  color: #5e786f;
  font-size: 0.78rem;
  font-weight: 650;
}

.stock-status-switch {
  display: flex;
  min-height: 46px;
  align-items: center;
  gap: 12px;
  border: 1px solid #d8e6de;
  border-radius: 10px;
  background: #f8fcfa;
  padding: 0 13px;
}

.stock-status-switch input {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0 0 0 0);
  white-space: nowrap;
}

.stock-status-switch-track {
  position: relative;
  display: inline-flex;
  width: 46px;
  height: 26px;
  flex: 0 0 auto;
  align-items: center;
  border-radius: 999px;
  background: #dce5df;
  transition: background 0.18s ease;
}

.stock-status-switch-thumb {
  position: absolute;
  left: 3px;
  width: 20px;
  height: 20px;
  border-radius: 50%;
  background: #ffffff;
  box-shadow: 0 3px 8px rgb(19 32 28 / 18%);
  transition: transform 0.18s ease;
}

.stock-status-switch input:checked + .stock-status-switch-track {
  background: #277867;
}

.stock-status-switch input:checked + .stock-status-switch-track .stock-status-switch-thumb {
  transform: translateX(20px);
}

.stock-status-switch input:focus-visible + .stock-status-switch-track {
  box-shadow: 0 0 0 3px rgb(39 120 103 / 15%);
}

.stock-status-switch-text {
  color: #384942;
  font-weight: 800;
}

.dialog-actions {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}

.dialog-actions--split {
  justify-content: space-between;
  align-items: center;
}

.dialog-actions-primary {
  display: flex;
  gap: 12px;
}

.product-dialog-delete-button.app-button--pill {
  border-color: #d6dde3;
  background: #eef1f3;
  color: #4b5563;
}

.product-dialog-delete-button.app-button--pill:hover:not(:disabled) {
  border-color: #b9c2ca;
  background: #e2e7ea;
  color: #374151;
}

:deep(.form-field--soft input),
:deep(.form-field--soft select),
:deep(.form-field--soft textarea) {
  border-color: #d8e6de;
  background: #f8fcfa;
}

:deep(.form-field input:focus),
:deep(.form-field select:focus),
:deep(.form-field textarea:focus) {
  border-color: #277867;
  box-shadow: 0 0 0 3px rgb(39 120 103 / 15%);
}

.dialog-actions :deep(.app-button--primary) {
  background: #277867;
  box-shadow: 0 10px 22px rgb(39 120 103 / 20%);
}

.dialog-actions :deep(.app-button--primary:hover:not(:disabled)) {
  background: #1f6154;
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

:deep(.rich-html-editor) {
  border-color: #d8e6de;
  background: #f8fcfa;
}

:deep(.rich-html-toolbar) {
  border-bottom-color: #e3eee8;
  background: #f4fbf7;
}

:deep(.rich-html-toolbar button) {
  border-color: #d8e6de;
  background: #ffffff;
  color: #1f6154;
}

:deep(.rich-html-toolbar button:hover) {
  border-color: #277867;
  color: #1f6154;
}

@media (max-width: 560px) {
  .product-dialog {
    padding: 18px;
  }

  .product-form-grid {
    grid-template-columns: 1fr;
    padding-right: 2px;
  }

  .dialog-actions {
    align-items: stretch;
    flex-direction: column;
  }

  .dialog-actions--split {
    align-items: stretch;
  }

  .dialog-actions-primary {
    flex-direction: column;
  }
}
</style>
