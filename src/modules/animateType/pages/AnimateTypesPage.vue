<script setup>
import { computed, onMounted, ref } from 'vue'
import PageShell from '@/shared/components/PageShell.vue'
import PanelCard from '@/shared/components/PanelCard.vue'
import FormField from '@/shared/components/FormField.vue'
import AppButton from '@/shared/components/AppButton.vue'
import IconActionButton from '@/shared/components/IconActionButton.vue'
import MessageBlock from '@/shared/components/MessageBlock.vue'
import AnimateTypeImagePicker from '@/modules/animateType/components/AnimateTypeImagePicker.vue'
import { useImageUpload } from '@/shared/composables/useImageUpload'
import { ALLOWED_IMAGE_LABEL } from '@/shared/constants/imageTypes'
import { NAV_ICON_PATHS } from '@/shared/constants/navigation'
import { listAnimateTypes, createAnimateType, updateAnimateType } from '@/modules/animateType/api/animateTypeApi'

const animateTypeIconPaths = NAV_ICON_PATHS.art

const animateTypes = ref([])
const form = ref({ id: null, name: '', imageUrl: '' })
const errorMessage = ref('')
const successMessage = ref('')
const isSaving = ref(false)

const isEditing = computed(() => form.value.id != null)

const { selectedImageFile, imagePreview, resetImageUpload, onImageChange } = useImageUpload({
  existingImageUrl: () => form.value.imageUrl,
  invalidTypeMessage: `作品圖片僅支援 ${ALLOWED_IMAGE_LABEL}。`,
  maxBytesMessage: '作品圖片不可超過 5MB。',
  onError: (message) => {
    errorMessage.value = message
  },
})

const loadAnimateTypes = async () => {
  try {
    animateTypes.value = await listAnimateTypes()
  } catch (err) {
    errorMessage.value = err?.message || '載入作品失敗。'
  }
}

const resetForm = () => {
  form.value = { id: null, name: '', imageUrl: '' }
  resetImageUpload()
}

const startEdit = (animateType) => {
  errorMessage.value = ''
  successMessage.value = ''
  resetImageUpload()
  form.value = {
    id: animateType.id,
    name: animateType.name || '',
    imageUrl: animateType.imageUrl || '',
  }
}

const submit = async () => {
  errorMessage.value = ''
  successMessage.value = ''

  const name = form.value.name.trim()
  if (!name) {
    errorMessage.value = '請輸入作品名稱。'
    return
  }

  const formData = new FormData()
  formData.append('Name', name)
  if (form.value.id != null) {
    formData.append('Id', String(form.value.id))
  }
  if (selectedImageFile.value) {
    formData.append('imageFile', selectedImageFile.value)
  } else if (form.value.imageUrl) {
    formData.append('ImageUrl', form.value.imageUrl)
  }

  isSaving.value = true
  try {
    if (form.value.id != null) {
      await updateAnimateType(formData)
      successMessage.value = '作品已更新。'
    } else {
      await createAnimateType(formData)
      successMessage.value = '作品已新增。'
    }
    resetForm()
    await loadAnimateTypes()
  } catch (err) {
    errorMessage.value = err?.message || '儲存失敗。'
  } finally {
    isSaving.value = false
  }
}

onMounted(loadAnimateTypes)
</script>

<template>
  <PageShell class="animate-types-page">
    <section class="animate-types-hero">
      <div class="animate-types-hero__title">
        <span class="animate-types-hero__icon" aria-hidden="true">
          <svg viewBox="0 0 24 24">
            <path v-for="path in animateTypeIconPaths" :key="path" :d="path" />
          </svg>
        </span>
        <h1>系統代碼管理</h1>
      </div>
    </section>

    <MessageBlock v-if="errorMessage" tone="error">{{ errorMessage }}</MessageBlock>
    <MessageBlock v-if="successMessage" tone="success">{{ successMessage }}</MessageBlock>

    <PanelCard accent>
      <div class="animate-type-panel-heading">
        <div class="animate-type-title-row">
          <span class="management-title-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24">
              <path v-for="path in animateTypeIconPaths" :key="path" :d="path" />
            </svg>
          </span>
          <div class="animate-type-title-copy">
            <h2>{{ isEditing ? '編輯作品' : '新增作品' }}</h2>
            <p>管理動漫作品與其圖片，圖片會顯示在前台「依作品逛」的圓形頭像。</p>
          </div>
        </div>
      </div>

      <form class="animate-type-form" @submit.prevent="submit">
        <FormField label="作品名稱">
          <input v-model="form.name" type="text" maxlength="100" placeholder="例如：間諜家家酒" />
        </FormField>

        <FormField as="div" label="作品圖片（上傳最大 5MB，jpg / png / webp / avif）" full>
          <AnimateTypeImagePicker
            :selected-file-name="selectedImageFile?.name || ''"
            :preview="imagePreview"
            @change="onImageChange"
          />
        </FormField>

        <div class="animate-type-form__actions">
          <AppButton
            type="submit"
            variant="primary"
            :icon="isEditing ? 'check' : 'plus'"
            :label="isEditing ? '儲存作品' : '新增作品'"
            :disabled="isSaving"
            :aria-busy="isSaving"
          />
          <AppButton
            v-if="isEditing"
            type="button"
            variant="ghost"
            icon="close"
            label="取消編輯"
            :disabled="isSaving"
            @click="resetForm"
          />
        </div>
      </form>
    </PanelCard>

    <PanelCard accent>
      <div class="animate-type-panel-heading">
        <div class="animate-type-title-row">
          <span class="management-title-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24">
              <path v-for="path in animateTypeIconPaths" :key="path" :d="path" />
            </svg>
          </span>
          <div class="animate-type-title-copy">
            <h2>作品列表</h2>
          </div>
          <span class="total-pill">{{ animateTypes.length }} 筆</span>
        </div>
      </div>

      <p v-if="!animateTypes.length" class="animate-type-list__empty">目前沒有作品。</p>
      <ul v-else class="animate-type-list">
        <li v-for="item in animateTypes" :key="item.id" class="animate-type-list__row">
          <span class="animate-type-list__thumb">
            <img v-if="item.imageUrl" :src="item.imageUrl" :alt="item.name" />
            <span v-else class="animate-type-list__thumb-empty">{{ (item.name || '?').slice(0, 1) }}</span>
          </span>
          <span class="animate-type-list__name">{{ item.name }}</span>
          <IconActionButton icon="edit" :label="`編輯作品：${item.name || ''}`" accent="#7a5bb0" @click="startEdit(item)" />
        </li>
      </ul>
    </PanelCard>
  </PageShell>
</template>

<style scoped lang="scss" src="../styles/animate-types.scss"></style>
