<script setup>
import { computed } from 'vue'
import AppButton from '@/shared/components/AppButton.vue'
import FormField from '@/shared/components/FormField.vue'
import IconButton from '@/shared/components/IconButton.vue'
import MessageBlock from '@/shared/components/MessageBlock.vue'
import AnimateTypeImagePicker from '@/modules/systemCode/components/AnimateTypeImagePicker.vue'
import { ADDRESS_KIND_OPTIONS } from '@/modules/systemCode/utils/systemCodeKinds'
import { SYSTEM_CODE_NAME_MAX_LENGTH } from '@/modules/systemCode/utils/systemCodeForm'

// 新增 / 編輯面板（頁面右側）。名稱由父層用 v-model:name 綁定；作品另有圖片（父層的 useImageUpload 管理）；
// 出貨方式的地址類型只顯示、不能改（改了會讓前台已存的地址對不上欄位）。
const props = defineProps({
  kind: {
    type: Object,
    required: true,
  },
  isEditing: {
    type: Boolean,
    default: false,
  },
  originalName: {
    type: String,
    default: '',
  },
  addressKind: {
    type: Number,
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
  selectedFileName: {
    type: String,
    default: '',
  },
  imagePreview: {
    type: String,
    default: '',
  },
  showRenameNote: {
    type: Boolean,
    default: false,
  },
})

const name = defineModel('name', { type: String, default: '' })

defineEmits(['submit', 'cancel', 'image-change'])

const title = computed(() => (props.isEditing ? `編輯${props.kind.label}` : `新增${props.kind.label}`))
const nameLength = computed(() => name.value.trim().length)
const addressKindOption = computed(
  () => ADDRESS_KIND_OPTIONS.find((option) => option.value === props.addressKind) || null,
)
</script>

<template>
  <section class="system-code-editor" :aria-label="title">
    <div class="system-code-editor__heading">
      <div>
        <p class="system-code-editor__eyebrow">{{ isEditing ? `目前名稱：${originalName}` : kind.label }}</p>
        <h3>{{ title }}</h3>
      </div>
      <IconButton variant="soft-close" aria-label="關閉" :disabled="isSaving" @click="$emit('cancel')" />
    </div>

    <MessageBlock v-if="errorMessage" tone="error">{{ errorMessage }}</MessageBlock>

    <form class="system-code-editor__form" novalidate @submit.prevent="$emit('submit')">
      <FormField :label="`${kind.label}名稱`">
        <input
          v-model="name"
          type="text"
          :maxlength="SYSTEM_CODE_NAME_MAX_LENGTH"
          :placeholder="kind.placeholder"
          autocomplete="off"
        />
      </FormField>
      <p class="system-code-editor__hint">
        <span>不可和其他{{ kind.label }}重名（含已停用的）</span>
        <span>{{ nameLength }} / {{ SYSTEM_CODE_NAME_MAX_LENGTH }}</span>
      </p>

      <FormField v-if="kind.hasImage" as="div" label="作品圖片（最大 5MB，jpg / png / webp / avif）">
        <AnimateTypeImagePicker
          :selected-file-name="selectedFileName"
          :preview="imagePreview"
          @change="$emit('image-change', $event)"
        />
      </FormField>

      <div v-if="kind.hasAddressKind" class="system-code-editor__readonly">
        <span class="system-code-editor__readonly-label">地址類型（固定，不能修改）</span>
        <strong>{{ addressKindOption?.label || (addressKind != null ? `#${addressKind}` : '未設定') }}</strong>
        <span v-if="addressKindOption?.note">{{ addressKindOption.note }}</span>
      </div>

      <p v-if="showRenameNote" class="system-code-editor__note">{{ kind.renameNote }}</p>

      <div class="system-code-editor__actions">
        <AppButton type="button" :disabled="isSaving" @click="$emit('cancel')">取消</AppButton>
        <AppButton type="submit" variant="primary" icon="check" :disabled="isSaving" :aria-busy="isSaving">
          {{ isEditing ? '儲存' : '新增' }}
        </AppButton>
      </div>
    </form>
  </section>
</template>

<style scoped>
.system-code-editor {
  display: grid;
  align-content: start;
  gap: 16px;
  border: 1px solid #c9bdd6;
  border-top: 4px solid #4c1d95;
  border-radius: 14px;
  background: #ffffff;
  box-shadow: 0 16px 36px rgb(30 16 51 / 10%);
  padding: 18px;
}

.system-code-editor__heading {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
}

.system-code-editor__heading h3 {
  margin: 0;
  color: #1e1033;
  font-size: 1.2rem;
  line-height: 1.3;
}

.system-code-editor__eyebrow {
  margin: 0 0 4px;
  color: #6f6280;
  font-size: 0.8rem;
  font-weight: 750;
  overflow-wrap: anywhere;
}

.system-code-editor__form {
  display: grid;
  gap: 12px;
}

.system-code-editor__hint {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  margin: -6px 0 0;
  color: #7d6f8e;
  font-size: 0.8rem;
  font-weight: 650;
}

.system-code-editor__readonly {
  display: grid;
  gap: 2px;
  border: 1px solid #e4dced;
  border-radius: 10px;
  background: #f8f6fa;
  color: #5c4e6e;
  font-size: 0.84rem;
  font-weight: 650;
  padding: 10px 12px;
}

.system-code-editor__readonly strong {
  color: #1e1033;
  font-size: 0.96rem;
}

.system-code-editor__readonly-label {
  color: #3d2463;
  font-weight: 800;
}

.system-code-editor__note {
  margin: 0;
  border: 1px solid #ecd9b0;
  border-radius: 10px;
  background: #fff8e8;
  color: #6b4b12;
  font-size: 0.86rem;
  font-weight: 650;
  line-height: 1.6;
  padding: 10px 12px;
}

.system-code-editor__actions {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  margin-top: 4px;
}

/* 面板很窄，圖片選擇與預覽改成上下排 */
.system-code-editor :deep(.animate-type-image-editor) {
  grid-template-columns: 1fr;
}

.system-code-editor :deep(.file-drop),
.system-code-editor :deep(.image-preview),
.system-code-editor :deep(.image-preview img) {
  min-height: 120px;
}
</style>
