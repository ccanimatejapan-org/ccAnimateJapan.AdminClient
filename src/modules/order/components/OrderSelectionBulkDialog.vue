<script setup>
import { computed, ref } from 'vue'
import AppButton from '@/shared/components/AppButton.vue'
import IconButton from '@/shared/components/IconButton.vue'
import { BULK_SELECTION_STATUS_OPTIONS } from '@/modules/order/utils/orderSelection'

// 勾選訂單後的批次確認視窗：mode = 'status'（選 3～7 其中一個狀態）、'email'（寄確認信）或 'line'（發 LINE 通知）。
const ORDER_STATUS_CUSTOMER_PAID = 3
const ORDER_STATUS_SHIPPED_TO_CUSTOMER = 6

const props = defineProps({
  mode: {
    type: String,
    required: true,
  },
  selectedCount: {
    type: Number,
    default: 0,
  },
  // status：實際會送出的筆數（已排除已取消）；email：會寄出的筆數（狀態 1、2）；line：狀態 1、2、6 且已綁定 LINE 的筆數
  actionableCount: {
    type: Number,
    default: 0,
  },
  skippedCount: {
    type: Number,
    default: 0,
  },
  isSubmitting: {
    type: Boolean,
    default: false,
  },
  progress: {
    type: Object,
    default: () => ({ done: 0, total: 0 }),
  },
  // line 模式的明細：{ arrivalCount, noLineCount, statusSkippedCount }
  linePlan: {
    type: Object,
    default: () => ({ arrivalCount: 0, noLineCount: 0, statusSkippedCount: 0 }),
  },
})

const emit = defineEmits(['close', 'confirm'])

const isStatusMode = computed(() => props.mode === 'status')
const isLineMode = computed(() => props.mode === 'line')
const isSendMode = computed(() => !isStatusMode.value)
const confirmationCardCount = computed(() => Math.max(0, props.actionableCount - (props.linePlan.arrivalCount || 0)))
const targetStatus = ref(null)
const targetLabel = computed(
  () => BULK_SELECTION_STATUS_OPTIONS.find((option) => option.value === targetStatus.value)?.label || '',
)

const title = computed(() => {
  if (isStatusMode.value) return '批次更新訂單狀態'
  if (isLineMode.value) return '批次發送 LINE 通知'
  return '批次寄送訂單確認信'
})

const canConfirm = computed(() =>
  !props.isSubmitting
  && props.actionableCount > 0
  && (!isStatusMode.value || targetStatus.value !== null),
)

const confirmLabel = computed(() => {
  if (isStatusMode.value) {
    if (props.isSubmitting) return '更新中...'
    return targetLabel.value ? `確認改為「${targetLabel.value}」` : '請先選擇狀態'
  }
  if (props.isSubmitting) return `發送中 ${props.progress.done} / ${props.progress.total}`
  return isLineMode.value ? `發送 ${props.actionableCount} 則 LINE 通知` : `寄出 ${props.actionableCount} 封確認信`
})

const confirm = () => {
  if (!canConfirm.value) return
  emit('confirm', isStatusMode.value ? targetStatus.value : undefined)
}
</script>

<template>
  <div class="modal-backdrop">
    <section class="selection-bulk-dialog" role="dialog" aria-modal="true" aria-labelledby="selection-bulk-title">
      <div class="dialog-heading">
        <h2 id="selection-bulk-title">{{ title }}</h2>
        <IconButton variant="soft-close" aria-label="關閉" :disabled="isSubmitting" @click="$emit('close')" />
      </div>

      <p class="bulk-dialog-copy">
        已勾選 <strong>{{ selectedCount }}</strong> 筆訂單
        <template v-if="isStatusMode">
          ，其中 <strong>{{ actionableCount }}</strong> 筆會更新<template v-if="skippedCount > 0">（{{ skippedCount }} 筆已取消，會略過）</template>。
          原本就是目標狀態的訂單不會變動。此操作無法自動還原。
        </template>
        <template v-else-if="isLineMode">
          ，其中 <strong>{{ actionableCount }}</strong> 筆會收到 LINE 通知<template v-if="skippedCount > 0">（<template v-if="linePlan.noLineCount > 0">{{ linePlan.noLineCount }} 筆未綁定 LINE</template><template v-if="linePlan.noLineCount > 0 && linePlan.statusSkippedCount > 0">、</template><template v-if="linePlan.statusSkippedCount > 0">{{ linePlan.statusSkippedCount }} 筆狀態不能發送</template>，會略過）</template>。
          只有「顧客已下單」「已寄送訂單確認信」「已聯絡顧客出貨事項」的訂單可以發送，訂單狀態不會改變。
        </template>
        <template v-else>
          ，其中 <strong>{{ actionableCount }}</strong> 筆會寄出確認信並改為「已寄送訂單確認信」<template v-if="skippedCount > 0">（{{ skippedCount }} 筆已付款、進入後續流程或已取消，會略過）</template>。
        </template>
      </p>

      <ul v-if="isLineMode && actionableCount > 0" class="bulk-dialog-breakdown">
        <li v-if="confirmationCardCount > 0">
          <strong>{{ confirmationCardCount }}</strong> 筆發「訂單確認」卡片（狀態「顧客已下單」「已寄送訂單確認信」）
        </li>
        <li v-if="linePlan.arrivalCount > 0">
          <strong>{{ linePlan.arrivalCount }}</strong> 筆發「到貨 / 出貨聯絡」卡片（狀態「已聯絡顧客出貨事項」）
        </li>
      </ul>

      <fieldset v-if="isStatusMode" class="status-choices" :disabled="isSubmitting">
        <legend>改為</legend>
        <label
          v-for="option in BULK_SELECTION_STATUS_OPTIONS"
          :key="option.value"
          class="status-choice"
          :class="{ 'status-choice--active': targetStatus === option.value }"
        >
          <input v-model="targetStatus" type="radio" name="bulk-target-status" :value="option.value" />
          <span>{{ option.label }}</span>
        </label>
      </fieldset>

      <p v-if="isStatusMode && targetStatus === ORDER_STATUS_CUSTOMER_PAID" class="bulk-dialog-note">
        改為「顧客已付款」時，付款狀態會一併設為「款項已收到」，補運費未付款的也會一起改成已付款。
      </p>
      <p v-if="isStatusMode && targetStatus === ORDER_STATUS_SHIPPED_TO_CUSTOMER" class="bulk-dialog-note">
        改為「已聯絡顧客出貨事項」不會自動發送 LINE 到貨通知；需要通知顧客時，請再用「發 LINE 通知」或訂單明細的 LINE 按鈕發送。
      </p>
      <p v-if="isLineMode && !isSubmitting" class="bulk-dialog-note">
        每則推播都會計入 LINE 官方帳號的每月訊息額度；同一筆訂單可重複發送，請避免重複按。
        賣貨便訂單的到貨卡片需要活動已設定 7-11 賣貨便連結，沒設定的會發送失敗並列在結果中。
      </p>
      <p v-if="isSendMode && isSubmitting" class="bulk-dialog-note" role="status">
        正在發送第 {{ Math.min(progress.done + 1, progress.total) }} / {{ progress.total }} 筆，請勿關閉頁面。
      </p>

      <div class="dialog-actions">
        <AppButton pill :disabled="isSubmitting" @click="$emit('close')">取消</AppButton>
        <AppButton variant="primary" pill :disabled="!canConfirm" @click="confirm">
          {{ confirmLabel }}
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

.selection-bulk-dialog {
  display: grid;
  align-content: start;
  width: min(100%, 520px);
  gap: 18px;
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

.status-choices {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(190px, 1fr));
  gap: 8px;
  margin: 0;
  border: 0;
  padding: 0;
}

.status-choices legend {
  margin-bottom: 8px;
  color: #59665f;
  font-size: 0.86rem;
  font-weight: 800;
}

.status-choice {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 44px;
  border: 1px solid #eaded2;
  border-radius: 10px;
  background: #ffffff;
  color: #25352f;
  cursor: pointer;
  font-weight: 750;
  padding: 0 12px;
}

.status-choice input {
  accent-color: #c48445;
}

.status-choice--active {
  border-color: #c48445;
  background: #fff4e6;
  color: #824b0d;
}

.status-choices:disabled .status-choice {
  cursor: not-allowed;
  opacity: 0.6;
}

.bulk-dialog-breakdown {
  display: grid;
  gap: 6px;
  margin: 0;
  color: #3d3832;
  font-size: 0.92rem;
  line-height: 1.6;
  padding-left: 20px;
}

.bulk-dialog-breakdown strong {
  color: #8a5b24;
}

.bulk-dialog-note {
  margin: 0;
  color: #7a6d63;
  font-size: 0.86rem;
  line-height: 1.6;
}

.dialog-actions {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}

@media (max-width: 560px) {
  .selection-bulk-dialog {
    padding: 18px;
  }

  .dialog-actions {
    align-items: stretch;
    flex-direction: column;
  }
}
</style>
