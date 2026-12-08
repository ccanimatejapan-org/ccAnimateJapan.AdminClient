<script setup>
import { computed } from 'vue'
import AppButton from '@/shared/components/AppButton.vue'
import IconButton from '@/shared/components/IconButton.vue'
import { getTotalUsage, getUsageCounts } from '@/modules/systemCode/utils/systemCodeKinds'

// 停用前的確認：列出目前使用量與停用後的影響。重新啟用不需要確認。
const props = defineProps({
  kind: {
    type: Object,
    required: true,
  },
  item: {
    type: Object,
    required: true,
  },
})

defineEmits(['close', 'confirm'])

const usageCounts = computed(() => getUsageCounts(props.kind, props.item).filter((usage) => usage.count > 0))
const isInUse = computed(() => getTotalUsage(props.kind, props.item) > 0)
</script>

<template>
  <div class="modal-backdrop" @click.self="$emit('close')">
    <section
      class="system-code-disable-dialog"
      role="dialog"
      aria-modal="true"
      aria-labelledby="system-code-disable-title"
    >
      <div class="dialog-heading">
        <h2 id="system-code-disable-title">停用{{ kind.label }}「{{ item.name || `#${item.id}` }}」？</h2>
        <IconButton variant="soft-close" aria-label="關閉" @click="$emit('close')" />
      </div>

      <p v-if="isInUse" class="dialog-usage">
        目前有
        <template v-for="(usage, index) in usageCounts" :key="usage.label">
          <template v-if="index">、</template><strong>{{ usage.count }}</strong> 筆{{ usage.label }}
        </template>
        在使用，停用後這些資料照常顯示名稱，不受影響。
      </p>
      <p v-else class="dialog-usage">目前沒有任何資料使用它。</p>

      <div class="dialog-effects">
        <p>停用後：</p>
        <ul>
          <li v-for="effect in kind.disableEffects" :key="effect">{{ effect }}</li>
          <li>之後可以隨時用開關重新啟用</li>
        </ul>
      </div>

      <div class="dialog-actions">
        <AppButton pill @click="$emit('close')">取消</AppButton>
        <AppButton class="dialog-confirm" pill variant="primary" icon="ban" @click="$emit('confirm')">
          停用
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
  background: rgb(30 16 51 / 46%);
  padding: 24px;
}

.system-code-disable-dialog {
  display: grid;
  width: min(100%, 480px);
  gap: 18px;
  border: 1px solid #c9bdd6;
  border-radius: 18px;
  background: #ffffff;
  box-shadow: 0 26px 76px rgb(30 16 51 / 24%);
  padding: 26px;
}

.dialog-heading {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 14px;
  border-bottom: 1px solid #e4dced;
  padding-bottom: 14px;
}

.dialog-heading h2 {
  margin: 0;
  color: #1e1033;
  font-size: 1.3rem;
  line-height: 1.35;
  overflow-wrap: anywhere;
}

.dialog-usage {
  margin: 0;
  color: #3d3547;
  line-height: 1.7;
}

.dialog-usage strong {
  color: #4c1d95;
  font-size: 1.05rem;
}

.dialog-effects {
  border: 1px solid #e4dced;
  border-radius: 12px;
  background: #faf8fc;
  color: #4a3f58;
  font-size: 0.92rem;
  line-height: 1.6;
  padding: 12px 16px;
}

.dialog-effects p {
  margin: 0 0 4px;
  font-weight: 800;
}

.dialog-effects ul {
  margin: 0;
  padding-left: 20px;
}

.dialog-actions {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}

/* 選擇器加長：頁面 scss 會把主要按鈕統一改紫色，停用鍵要維持灰色 */
.system-code-disable-dialog .dialog-actions .dialog-confirm {
  --app-button-accent: #5b5563;
  --app-button-accent-hover: #433e4a;
}

@media (max-width: 560px) {
  .system-code-disable-dialog {
    padding: 18px;
  }

  .dialog-actions {
    flex-direction: column-reverse;
    align-items: stretch;
  }
}
</style>
