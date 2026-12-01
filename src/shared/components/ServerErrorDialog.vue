<script setup>
import { computed, nextTick, ref, watch } from 'vue'
import AppButton from '@/shared/components/AppButton.vue'
import IconButton from '@/shared/components/IconButton.vue'
import { useUiStore } from '@/shared/stores/uiStore'
import { formatServerErrorReports } from '@/shared/api/serverErrorReport'
import { formatDateTime } from '@/shared/utils/format'

// 全域錯誤彈窗：httpClient 遇到伺服器端錯誤（500 以上、連不到伺服器、逾時）時由 uiStore 開啟。
// 顯示後端的中文原因與錯誤代碼（= 後端 log 的 TraceId），可一鍵複製給開發者查 log。
const uiStore = useUiStore()
const reports = computed(() => uiStore.serverErrors)
const isOpen = computed(() => reports.value.length > 0)
const latest = computed(() => reports.value[0] || null)
const earlier = computed(() => reports.value.slice(1))

const dismissButton = ref(null)
const copyLabel = ref('複製錯誤資訊')
let previousFocus = null
let copyResetTimer = null

const dismiss = () => {
  uiStore.dismissServerErrors()
}

const copyReports = async () => {
  const text = formatServerErrorReports(reports.value)
  try {
    await navigator.clipboard.writeText(text)
    copyLabel.value = '已複製'
  } catch (_) {
    copyLabel.value = '無法複製，請手動選取文字'
  }
  clearTimeout(copyResetTimer)
  copyResetTimer = setTimeout(() => {
    copyLabel.value = '複製錯誤資訊'
  }, 2000)
}

const onKeydown = (event) => {
  if (event.key === 'Escape') {
    event.stopPropagation()
    dismiss()
  }
}

// 開啟時把焦點移到「我知道了」，關閉後還給原本的元素。
watch(isOpen, async (open) => {
  if (open) {
    previousFocus = document.activeElement
    await nextTick()
    dismissButton.value?.$el?.focus?.()
  } else {
    copyLabel.value = '複製錯誤資訊'
    if (previousFocus instanceof HTMLElement && previousFocus.isConnected) previousFocus.focus()
    previousFocus = null
  }
})
</script>

<template>
  <Teleport to="body">
    <div v-if="isOpen && latest" class="server-error-backdrop" @keydown="onKeydown">
      <section
        class="server-error-dialog"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="server-error-title"
        aria-describedby="server-error-message"
      >
        <div class="server-error-heading">
          <h2 id="server-error-title">系統發生錯誤</h2>
          <IconButton variant="soft-close" aria-label="關閉" @click="dismiss" />
        </div>

        <p id="server-error-message" class="server-error-message">{{ latest.message }}</p>

        <dl class="server-error-details">
          <template v-if="latest.errorId">
            <dt>錯誤代碼</dt>
            <dd><code>{{ latest.errorId }}</code></dd>
          </template>
          <template v-if="latest.request">
            <dt>請求</dt>
            <dd><code>{{ latest.request }}</code></dd>
          </template>
          <dt>時間</dt>
          <dd>{{ formatDateTime(latest.occurredAt) }}</dd>
        </dl>

        <details v-if="earlier.length" class="server-error-earlier">
          <summary>另外還有 {{ earlier.length }} 個錯誤</summary>
          <ul>
            <li v-for="report in earlier" :key="`${report.request}|${report.message}`">
              <span>{{ report.message }}</span>
              <small>
                {{ report.request }}<template v-if="report.errorId">・{{ report.errorId }}</template>
              </small>
            </li>
          </ul>
        </details>

        <p class="server-error-hint">
          如果問題持續發生，請按「複製錯誤資訊」，把內容提供給系統管理員，方便從錯誤代碼查詢原因。
        </p>

        <div class="server-error-actions">
          <AppButton icon="copy" @click="copyReports">{{ copyLabel }}</AppButton>
          <AppButton ref="dismissButton" variant="primary" @click="dismiss">我知道了</AppButton>
        </div>
      </section>
    </div>
  </Teleport>
</template>

<style scoped>
/* 比全域 loading 遮罩（9999）高：其他請求還在跑時也要看得到錯誤。 */
.server-error-backdrop {
  position: fixed;
  inset: 0;
  z-index: 10000;
  display: grid;
  place-items: center;
  background: rgb(19 32 28 / 46%);
  padding: 16px;
}

.server-error-dialog {
  display: grid;
  width: min(100%, 520px);
  max-height: calc(100vh - 32px);
  gap: 16px;
  overflow: auto;
  border: 1px solid #efc2c2;
  border-top: 4px solid #b84d55;
  border-radius: 18px;
  background: #ffffff;
  box-shadow: 0 26px 76px rgb(120 39 47 / 20%);
  padding: 24px;
}

.server-error-heading {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
}

.server-error-heading h2 {
  margin: 0;
  color: #9d2b2f;
  font-size: 1.25rem;
}

.server-error-message {
  margin: 0;
  border: 1px solid #efc2c2;
  border-radius: 12px;
  background: #fff3f0;
  color: #7f2427;
  font-weight: 700;
  line-height: 1.6;
  overflow-wrap: anywhere;
  padding: 12px 14px;
}

.server-error-details {
  display: grid;
  grid-template-columns: max-content 1fr;
  gap: 6px 14px;
  margin: 0;
  color: #25352f;
  font-size: 0.92rem;
}

.server-error-details dt {
  color: #5e786f;
  font-weight: 700;
}

.server-error-details dd {
  margin: 0;
  min-width: 0;
  overflow-wrap: anywhere;
}

.server-error-details code,
.server-error-earlier small {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 0.86rem;
}

.server-error-earlier {
  border: 1px solid #e3eee8;
  border-radius: 12px;
  padding: 10px 14px;
  font-size: 0.9rem;
}

.server-error-earlier summary {
  cursor: pointer;
  color: #5e786f;
  font-weight: 700;
}

.server-error-earlier ul {
  display: grid;
  gap: 8px;
  margin: 10px 0 0;
  padding: 0;
  list-style: none;
}

.server-error-earlier li {
  display: grid;
  gap: 2px;
  overflow-wrap: anywhere;
}

.server-error-earlier small {
  color: #5e786f;
}

.server-error-hint {
  margin: 0;
  color: #5e786f;
  font-size: 0.88rem;
  line-height: 1.6;
}

.server-error-actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 10px;
}

@media (max-width: 480px) {
  .server-error-actions > * {
    flex: 1 1 100%;
  }
}
</style>
