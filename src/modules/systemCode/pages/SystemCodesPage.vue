<script setup>
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import PageShell from '@/shared/components/PageShell.vue'
import PanelCard from '@/shared/components/PanelCard.vue'
import AppButton from '@/shared/components/AppButton.vue'
import MessageBlock from '@/shared/components/MessageBlock.vue'
import SystemCodeList from '@/modules/systemCode/components/SystemCodeList.vue'
import SystemCodeEditor from '@/modules/systemCode/components/SystemCodeEditor.vue'
import SystemCodeDisableDialog from '@/modules/systemCode/components/SystemCodeDisableDialog.vue'
import StatusCodeReference from '@/modules/systemCode/components/StatusCodeReference.vue'
import { useConfirmDialog } from '@/shared/composables/useConfirmDialog'
import { useDialogScrollLock } from '@/shared/composables/useDialogScrollLock'
import { useImageUpload } from '@/shared/composables/useImageUpload'
import { ALLOWED_IMAGE_LABEL } from '@/shared/constants/imageTypes'
import { NAV_ICON_PATHS } from '@/shared/constants/navigation'
import { ROUTE_NAMES } from '@/shared/constants/routes'
import {
  createAnimateType,
  createSystemCode,
  listSystemCodes,
  setSystemCodeEnabled,
  updateAnimateType,
  updateSystemCode,
} from '@/modules/systemCode/api/systemCodeApi'
import {
  DEFAULT_SYSTEM_CODE_KIND,
  STATUS_REFERENCE_TAB,
  SYSTEM_CODE_KINDS,
  getSystemCodeKind,
  isStatusReferenceTab,
} from '@/modules/systemCode/utils/systemCodeKinds'
import { STATUS_CODE_GROUPS } from '@/modules/systemCode/utils/statusCodeReference'
import {
  SYSTEM_CODE_STATUS_FILTERS,
  countEnabledSystemCodes,
  filterSystemCodes,
  isLastEnabledLocked,
  isSystemCodeNameChanged,
  mapSystemCodeFromApi,
  validateSystemCodeName,
} from '@/modules/systemCode/utils/systemCodeForm'

// 系統代碼管理：作品 / 活動種類 / 商品種類 / 出貨方式，加上唯讀的「狀態碼參考」，同一頁分頁切換
// （網址 /system-codes/:kind）。可編輯的代碼只做「新增、改名、停用 / 重新啟用」，不做排序、不做實體刪除；
// 出貨方式不開放新增、至少保留一個啟用中（canCreate / keepOneEnabled，後端也會擋）。停用規則與影響見後端
// AdminAPI `Application/SystemCodes/`；其他頁面的下拉選單過濾見 shared/utils/systemCodeOptions。

const iconPaths = NAV_ICON_PATHS.art

const route = useRoute()
const router = useRouter()

const createEmptyLists = () => Object.fromEntries(SYSTEM_CODE_KINDS.map((kind) => [kind.key, []]))
const listsByKind = reactive(createEmptyLists())
const loadingByKind = reactive({})
const loadedByKind = reactive({})
const loadTokens = {}

const statusMessage = ref('')
const errorMessage = ref('')
const keyword = ref('')
const statusFilter = ref('all')
const mutatingId = ref(null)

const editor = reactive({ isOpen: false, id: null, name: '', originalName: '', imageUrl: '', addressKind: null })
const editorError = ref('')
const isSaving = ref(false)

const isKnownTab = (key) => Boolean(getSystemCodeKind(key)) || isStatusReferenceTab(key)

const isReferenceTab = computed(() => isStatusReferenceTab(route.params.kind))
// 在狀態碼參考分頁時 activeKind 仍指向預設種類（面板不顯示），讓下面的 computed 不用處理 null。
const activeKindKey = computed(() => getSystemCodeKind(route.params.kind)?.key || DEFAULT_SYSTEM_CODE_KIND)
const activeTabKey = computed(() => (isReferenceTab.value ? STATUS_REFERENCE_TAB.key : activeKindKey.value))
const activeKind = computed(() => getSystemCodeKind(activeKindKey.value))
const activeItems = computed(() => listsByKind[activeKindKey.value] || [])
const visibleItems = computed(() =>
  filterSystemCodes(activeItems.value, { keyword: keyword.value, status: statusFilter.value }),
)
const isActiveLoading = computed(() => Boolean(loadingByKind[activeKindKey.value]))
const emptyText = computed(() => {
  if (activeItems.value.length) return '沒有符合條件的項目。'
  return activeKind.value.canCreate
    ? `目前沒有${activeKind.value.label}，按右上角 ＋ 新增。`
    : `目前沒有${activeKind.value.label}。`
})

const {
  isConfirmDialogOpen: isDisableDialogOpen,
  pendingConfirmTarget: pendingDisableItem,
  requestConfirm: requestDisableConfirm,
  resolveConfirm: resolveDisableConfirm,
} = useConfirmDialog()

useDialogScrollLock(isDisableDialogOpen)

const { selectedImageFile, imagePreview, resetImageUpload, onImageChange } = useImageUpload({
  existingImageUrl: () => editor.imageUrl,
  invalidTypeMessage: `作品圖片僅支援 ${ALLOWED_IMAGE_LABEL}。`,
  maxBytesMessage: '作品圖片不可超過 5MB。',
  onError: (message) => {
    editorError.value = message
  },
})

const showRenameNote = computed(
  () => editor.id != null && isSystemCodeNameChanged(editor.name, editor.originalName),
)

const getItemLabel = (item) => item?.name || `#${item?.id ?? ''}`

const clearMessages = () => {
  statusMessage.value = ''
  errorMessage.value = ''
}

// 每種代碼各自的 request token，避免舊回應蓋掉新資料（例如儲存後重新載入時又切換分頁）。
const loadKind = async (kindKey) => {
  const token = (loadTokens[kindKey] || 0) + 1
  loadTokens[kindKey] = token
  loadingByKind[kindKey] = true

  try {
    const items = await listSystemCodes(kindKey)
    if (loadTokens[kindKey] !== token) return
    listsByKind[kindKey] = items.map(mapSystemCodeFromApi)
    loadedByKind[kindKey] = true
  } catch (err) {
    if (loadTokens[kindKey] !== token) return
    errorMessage.value = err?.message || `載入${getSystemCodeKind(kindKey)?.label || '系統代碼'}失敗。`
  } finally {
    if (loadTokens[kindKey] === token) loadingByKind[kindKey] = false
  }
}

const closeEditor = () => {
  editor.isOpen = false
  editor.id = null
  editor.name = ''
  editor.originalName = ''
  editor.imageUrl = ''
  editor.addressKind = null
  editorError.value = ''
  resetImageUpload()
}

const openCreateEditor = () => {
  if (!activeKind.value.canCreate) return

  closeEditor()
  clearMessages()
  editor.isOpen = true
}

const openEditEditor = (item) => {
  if (!item.isEnabled) return

  closeEditor()
  clearMessages()
  editor.isOpen = true
  editor.id = item.id
  editor.name = item.name
  editor.originalName = item.name
  editor.imageUrl = item.imageUrl
  editor.addressKind = item.addressKind
}

const selectKind = (kindKey) => {
  if (kindKey === activeTabKey.value) return
  router.replace({ name: ROUTE_NAMES.SYSTEM_CODES, params: { kind: kindKey } })
}

const buildAnimateTypeFormData = (name) => {
  const formData = new FormData()
  formData.append('Name', name)
  if (editor.id != null) formData.append('Id', String(editor.id))
  if (selectedImageFile.value) {
    formData.append('imageFile', selectedImageFile.value)
  } else if (editor.imageUrl) {
    formData.append('ImageUrl', editor.imageUrl)
  }
  return formData
}

const submitEditor = async () => {
  if (isSaving.value) return

  const kindKey = activeKindKey.value
  const kind = activeKind.value
  const validationError = validateSystemCodeName(editor.name, listsByKind[kindKey], editor.id)
  if (validationError) {
    editorError.value = validationError
    return
  }

  const name = editor.name.trim()
  const isEditing = editor.id != null
  isSaving.value = true
  editorError.value = ''
  clearMessages()

  try {
    if (kind.hasImage) {
      const formData = buildAnimateTypeFormData(name)
      await (isEditing ? updateAnimateType(formData) : createAnimateType(formData))
    } else if (isEditing) {
      await updateSystemCode(kindKey, editor.id, name)
    } else {
      await createSystemCode(kindKey, name)
    }

    statusMessage.value = isEditing ? `已更新${kind.label}「${name}」。` : `已新增${kind.label}「${name}」。`
    closeEditor()
    await loadKind(kindKey)
  } catch (err) {
    editorError.value = err?.message || '儲存失敗。'
  } finally {
    isSaving.value = false
  }
}

// 開關：停用要先確認（列出影響），重新啟用直接做。最後一個啟用中的出貨方式不能停用（列表也鎖住開關）。
const toggleItem = async (item) => {
  if (mutatingId.value != null) return

  const kindKey = activeKindKey.value
  const kind = activeKind.value
  const nextEnabled = !item.isEnabled

  if (!nextEnabled && isLastEnabledLocked(kind, item, listsByKind[kindKey])) {
    errorMessage.value = `至少要保留一個啟用中的${kind.label}。`
    return
  }

  if (!nextEnabled && !(await requestDisableConfirm(item))) return

  mutatingId.value = item.id
  clearMessages()

  try {
    const response = await setSystemCodeEnabled(kindKey, item.id, nextEnabled)
    const updated = response?.data ? mapSystemCodeFromApi(response.data) : { ...item, isEnabled: nextEnabled }
    listsByKind[kindKey] = listsByKind[kindKey].map((current) => (current.id === item.id ? updated : current))

    if (!nextEnabled && editor.id === item.id) closeEditor()
    statusMessage.value = nextEnabled
      ? `已重新啟用${kind.label}「${getItemLabel(item)}」。`
      : `已停用${kind.label}「${getItemLabel(item)}」。`
  } catch (err) {
    errorMessage.value = err?.message || (nextEnabled ? '重新啟用失敗。' : '停用失敗。')
  } finally {
    mutatingId.value = null
  }
}

// 網址的 kind 不認得（或沒給）時導回預設分頁；切換分頁時關掉編輯面板、清掉篩選與訊息。
watch(
  () => route.params.kind,
  (kind) => {
    if (!isKnownTab(kind)) {
      router.replace({ name: ROUTE_NAMES.SYSTEM_CODES, params: { kind: DEFAULT_SYSTEM_CODE_KIND } })
      return
    }

    resolveDisableConfirm(false)
    closeEditor()
    clearMessages()
    keyword.value = ''
    statusFilter.value = 'all'
    if (getSystemCodeKind(kind) && !loadedByKind[kind] && !loadingByKind[kind]) loadKind(kind)
  },
)

onMounted(() => {
  if (!isKnownTab(route.params.kind)) {
    router.replace({ name: ROUTE_NAMES.SYSTEM_CODES, params: { kind: DEFAULT_SYSTEM_CODE_KIND } })
  }
  // 可編輯的代碼一起載入，分頁上的數量才會一開始就正確（狀態碼參考是前端常數，不用載）。
  SYSTEM_CODE_KINDS.forEach((kind) => loadKind(kind.key))
})
</script>

<template>
  <PageShell class="system-codes-page">
    <section class="system-codes-hero">
      <div class="system-codes-hero__title">
        <span class="system-codes-hero__icon" aria-hidden="true">
          <svg viewBox="0 0 24 24">
            <path v-for="path in iconPaths" :key="path" :d="path" />
          </svg>
        </span>
        <div>
          <h1>系統代碼管理</h1>
          <p>
            管理各頁下拉選單的選項。用不到的請「停用」：舊資料照常顯示，只是不能再被選。
            寫在程式裡的狀態碼可到「{{ STATUS_REFERENCE_TAB.label }}」查詢（唯讀）。
          </p>
        </div>
      </div>
    </section>

    <div class="system-codes-tabs" role="tablist" aria-label="代碼種類">
      <button
        v-for="kind in SYSTEM_CODE_KINDS"
        :key="kind.key"
        class="system-codes-tab"
        :class="{ 'is-active': kind.key === activeTabKey }"
        type="button"
        role="tab"
        :aria-selected="kind.key === activeTabKey"
        @click="selectKind(kind.key)"
      >
        <span>{{ kind.label }}</span>
        <span class="system-codes-tab__count" :title="`啟用中 ${countEnabledSystemCodes(listsByKind[kind.key])} 筆`">
          {{ loadedByKind[kind.key] ? countEnabledSystemCodes(listsByKind[kind.key]) : '–' }}
        </span>
      </button>
      <button
        class="system-codes-tab system-codes-tab--reference"
        :class="{ 'is-active': isReferenceTab }"
        type="button"
        role="tab"
        :aria-selected="isReferenceTab"
        @click="selectKind(STATUS_REFERENCE_TAB.key)"
      >
        <span>{{ STATUS_REFERENCE_TAB.label }}</span>
        <span class="system-codes-tab__count" :title="`${STATUS_CODE_GROUPS.length} 組狀態碼，唯讀`">唯讀</span>
      </button>
    </div>

    <MessageBlock v-if="errorMessage" tone="error">{{ errorMessage }}</MessageBlock>
    <MessageBlock v-if="statusMessage" tone="success">{{ statusMessage }}</MessageBlock>

    <PanelCard
      v-if="isReferenceTab"
      accent
      class="system-codes-panel"
      role="tabpanel"
      :aria-label="STATUS_REFERENCE_TAB.label"
    >
      <StatusCodeReference />
    </PanelCard>

    <div v-else class="system-codes-layout" :class="{ 'has-editor': editor.isOpen }">
      <PanelCard accent class="system-codes-panel" role="tabpanel" :aria-label="activeKind.label">
        <div class="system-codes-panel__heading">
          <div class="system-codes-panel__title">
            <h2>{{ activeKind.label }}</h2>
            <p>{{ activeKind.description }}</p>
          </div>
          <AppButton
            v-if="activeKind.canCreate"
            variant="primary"
            icon="plus"
            :label="`新增${activeKind.label}`"
            :disabled="isSaving"
            @click="openCreateEditor"
          />
        </div>

        <div class="system-codes-toolbar">
          <input
            v-model="keyword"
            class="system-codes-search"
            type="search"
            :placeholder="`搜尋${activeKind.label}名稱`"
            :aria-label="`搜尋${activeKind.label}名稱`"
          />
          <div class="system-codes-status" role="group" aria-label="狀態">
            <button
              v-for="filter in SYSTEM_CODE_STATUS_FILTERS"
              :key="filter.key"
              type="button"
              :class="{ 'is-active': statusFilter === filter.key }"
              :aria-pressed="statusFilter === filter.key"
              @click="statusFilter = filter.key"
            >
              {{ filter.label }}
            </button>
          </div>
          <span class="system-codes-total">
            啟用 {{ countEnabledSystemCodes(activeItems) }} / 共 {{ activeItems.length }}
          </span>
        </div>

        <SystemCodeList
          :kind="activeKind"
          :items="visibleItems"
          :all-items="activeItems"
          :is-loading="isActiveLoading"
          :empty-text="emptyText"
          :editing-id="editor.id"
          :mutating-id="mutatingId"
          @toggle="toggleItem"
          @edit="openEditEditor"
        />
      </PanelCard>

      <SystemCodeEditor
        v-if="editor.isOpen"
        v-model:name="editor.name"
        class="system-codes-editor"
        :kind="activeKind"
        :is-editing="editor.id != null"
        :original-name="editor.originalName"
        :address-kind="editor.addressKind"
        :is-saving="isSaving"
        :error-message="editorError"
        :selected-file-name="selectedImageFile?.name || ''"
        :image-preview="imagePreview"
        :show-rename-note="showRenameNote"
        @submit="submitEditor"
        @cancel="closeEditor"
        @image-change="onImageChange"
      />
    </div>

    <SystemCodeDisableDialog
      v-if="isDisableDialogOpen && pendingDisableItem"
      :kind="activeKind"
      :item="pendingDisableItem"
      @close="resolveDisableConfirm(false)"
      @confirm="resolveDisableConfirm(true)"
    />
  </PageShell>
</template>

<style scoped lang="scss" src="../styles/system-codes.scss"></style>
