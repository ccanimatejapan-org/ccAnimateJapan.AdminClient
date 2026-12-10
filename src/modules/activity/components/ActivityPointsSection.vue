<script setup>
import { computed, nextTick, ref, watch } from 'vue'
import AppButton from '@/shared/components/AppButton.vue'
import IconButton from '@/shared/components/IconButton.vue'
import MessageBlock from '@/shared/components/MessageBlock.vue'
import { issueActivityPoints, previewActivityPoints } from '@/modules/activity/api/activityApi'
import {
  buildActivityPointIssueMessage,
  getActivityPointBlockReason,
  getActivityPointConfirmRows,
  getActivityPointStats,
} from '@/modules/activity/utils/activityPoints'

// 活動詳情抽屜的「集點」區塊（畫面 A7）：先打預覽 API 顯示人數，按「發放本活動點數」再拿一次最新預覽、
// 確認後才寫入。還有狀態 1–3 的訂單時按鈕鎖住（後端也會擋）。可以重複按，只補發還沒拿到的人。
const props = defineProps({
  activityId: {
    type: Number,
    required: true,
  },
  activityName: {
    type: String,
    default: '',
  },
})

const preview = ref(null)
const isLoading = ref(false)
const loadError = ref('')
const successMessage = ref('')
const isConfirmOpen = ref(false)
const isIssuing = ref(false)
const issueError = ref('')
const confirmButtonEl = ref(null)
let requestToken = 0

const stats = computed(() => getActivityPointStats(preview.value))
const blockReason = computed(() => getActivityPointBlockReason(preview.value))
const confirmRows = computed(() => getActivityPointConfirmRows(preview.value))
const canIssue = computed(() => Boolean(preview.value?.canIssue) && !blockReason.value)

// 回 true＝拿到這個活動最新的預覽
const loadPreview = async ({ silent = true } = {}) => {
  const token = ++requestToken
  const activityId = props.activityId
  isLoading.value = true
  loadError.value = ''
  try {
    const result = await previewActivityPoints(activityId, { silent })
    if (token !== requestToken) return false
    preview.value = result
    return true
  } catch (err) {
    if (token !== requestToken) return false
    preview.value = null
    loadError.value = err?.message || '集點資料載入失敗'
    return false
  } finally {
    if (token === requestToken) isLoading.value = false
  }
}

// 抽屜切上一筆 / 下一筆時換活動
watch(
  () => props.activityId,
  () => {
    preview.value = null
    successMessage.value = ''
    isConfirmOpen.value = false
    loadPreview()
  },
  { immediate: true },
)

const openConfirm = async () => {
  successMessage.value = ''
  issueError.value = ''
  // 抽屜可能開很久，用最新的人數確認
  const loaded = await loadPreview({ silent: false })
  if (!loaded || !canIssue.value) return
  isConfirmOpen.value = true
  await nextTick()
  confirmButtonEl.value?.$el?.focus?.()
}

const closeConfirm = () => {
  if (isIssuing.value) return
  isConfirmOpen.value = false
}

const confirmIssue = async () => {
  if (isIssuing.value) return
  const activityId = props.activityId
  isIssuing.value = true
  issueError.value = ''
  try {
    const result = await issueActivityPoints(activityId)
    if (activityId !== props.activityId) return
    isConfirmOpen.value = false
    successMessage.value = buildActivityPointIssueMessage(result)
  } catch (err) {
    issueError.value = err?.message || '發放點數失敗，這次沒有發出任何點數。'
  } finally {
    isIssuing.value = false
  }
  if (activityId === props.activityId) await loadPreview()
}

// 對話框在 body 底下（抽屜外），Esc 只關對話框、不要連抽屜一起關
const onConfirmKeydown = (event) => {
  if (event.key === 'Escape') {
    event.preventDefault()
    closeConfirm()
  }
  event.stopPropagation()
}
</script>

<template>
  <section class="activity-points" aria-labelledby="activity-detail-points">
    <h3 id="activity-detail-points">集點</h3>

    <MessageBlock v-if="loadError" tone="error">{{ loadError }}</MessageBlock>
    <p v-else-if="!preview" class="activity-points__loading">{{ isLoading ? '讀取中...' : '' }}</p>
    <template v-else>
      <dl class="activity-points__stats" :aria-busy="isLoading">
        <div
          v-for="stat in stats"
          :key="stat.key"
          :class="{ 'is-highlight': stat.highlight, 'is-warn': stat.warn }"
        >
          <dt>{{ stat.label }}</dt>
          <dd>{{ stat.value }}</dd>
        </div>
      </dl>
      <p class="activity-points__note">
        資格：這個活動有任一張「款項已收到」且訂單狀態到「預購已完成」以後的訂單。同一位會員不管幾張單都只發 1 點。
        還有訂單在狀態 1–3 時不能發；卡住不付款的訂單要先取消。
      </p>
      <MessageBlock v-if="successMessage" tone="success" module="activity" role="status">{{ successMessage }}</MessageBlock>
      <div class="activity-points__actions">
        <span v-if="blockReason" class="activity-points__reason">{{ blockReason }}</span>
        <AppButton
          pill
          variant="primary"
          icon="stampCard"
          :disabled="!canIssue || isLoading"
          @click="openConfirm"
        >
          發放本活動點數
        </AppButton>
      </div>
    </template>

    <Teleport to="body">
      <div v-if="isConfirmOpen" class="activity-points-backdrop" @click.self="closeConfirm" @keydown="onConfirmKeydown">
        <section
          class="activity-points-dialog"
          role="dialog"
          aria-modal="true"
          aria-labelledby="activity-points-confirm-title"
        >
          <div class="activity-points-dialog__heading">
            <h2 id="activity-points-confirm-title">發放「{{ activityName || `活動 #${activityId}` }}」點數？</h2>
            <IconButton variant="soft-close" aria-label="關閉" :disabled="isIssuing" @click="closeConfirm" />
          </div>
          <ul class="activity-points-dialog__rows">
            <li v-for="row in confirmRows" :key="row.key">
              <span class="activity-points-dialog__tag" :class="`is-${row.tone}`">{{ row.tag }}</span>
              <span>
                <b>{{ row.text }}</b>
                <small v-if="row.note">．{{ row.note }}</small>
              </span>
            </li>
          </ul>
          <p class="activity-points__note">發放後會出現在顧客詳情與前台集點卡。要收回請用「調整點數」或取消訂單。</p>
          <MessageBlock v-if="issueError" tone="error" role="alert">{{ issueError }}</MessageBlock>
          <div class="activity-points-dialog__actions">
            <AppButton pill :disabled="isIssuing" @click="closeConfirm">取消</AppButton>
            <AppButton
              ref="confirmButtonEl"
              pill
              variant="primary"
              :disabled="isIssuing"
              :aria-busy="isIssuing"
              @click="confirmIssue"
            >
              {{ isIssuing ? '發放中...' : '確認發放' }}
            </AppButton>
          </div>
        </section>
      </div>
    </Teleport>
  </section>
</template>

<style scoped>
/* 標題、清單外觀跟抽屜其他段落一致（活動紅）；數字格用優惠券與點數的莓紅標重點 */
.activity-points {
  display: grid;
  gap: 8px;
}

.activity-points h3 {
  margin: 0;
  color: #8f3f47;
  font-size: 0.82rem;
  font-weight: 900;
  letter-spacing: 0.06em;
}

.activity-points__loading {
  margin: 0;
  min-height: 1.2em;
  color: #8a8f8c;
  font-size: 0.9rem;
}

.activity-points__stats {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 8px;
  margin: 0;
}

.activity-points__stats > div {
  display: grid;
  gap: 4px;
  border: 1px solid #f0e7df;
  border-radius: 12px;
  background: #fffdf9;
  padding: 10px;
}

.activity-points__stats > div.is-highlight {
  border-color: #e3c3d1;
  background: #fbf1f5;
}

.activity-points__stats > div.is-warn {
  border-color: #efc2c2;
  background: #fff3f0;
}

.activity-points__stats dt {
  color: #6b6058;
  font-size: 0.78rem;
  font-weight: 700;
}

.activity-points__stats > div.is-highlight dt {
  color: #8a3459;
}

.activity-points__stats dd {
  margin: 0;
  color: #13201c;
  font-size: 1rem;
  font-weight: 900;
}

.activity-points__note {
  margin: 0;
  color: #6b6058;
  font-size: 0.84rem;
  line-height: 1.6;
}

.activity-points__actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: 10px;
}

.activity-points__reason {
  color: #9d2b2f;
  font-size: 0.86rem;
  font-weight: 700;
}

.activity-points :deep(.app-button--primary),
.activity-points-dialog :deep(.app-button--primary) {
  --app-button-accent: #a8456f;
  --app-button-accent-hover: #8a3459;
}

/* 確認對話框：蓋在詳細資料抽屜（z-index 30）上面 */
.activity-points-backdrop {
  position: fixed;
  inset: 0;
  z-index: 40;
  display: grid;
  place-items: center;
  overflow: hidden;
  overscroll-behavior: contain;
  background: rgb(43 16 30 / 46%);
  padding: 24px;
}

.activity-points-dialog {
  display: grid;
  width: min(100%, 500px);
  max-height: calc(100vh - 48px);
  overflow: auto;
  gap: 14px;
  border: 1px solid #e3c3d1;
  border-radius: 18px;
  background: #ffffff;
  box-shadow: 0 26px 76px rgb(43 16 30 / 24%);
  padding: 24px;
}

.activity-points-dialog__heading {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 14px;
  border-bottom: 1px solid #f0dde6;
  padding-bottom: 12px;
}

.activity-points-dialog__heading h2 {
  margin: 0;
  color: #2b1720;
  font-size: 1.2rem;
  line-height: 1.4;
  overflow-wrap: anywhere;
}

.activity-points-dialog__rows {
  display: grid;
  gap: 8px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.activity-points-dialog__rows li {
  display: grid;
  grid-template-columns: 4.2em minmax(0, 1fr);
  align-items: center;
  gap: 10px;
  border: 1px solid #f0dde6;
  border-radius: 12px;
  background: #fffafc;
  color: #2b1720;
  padding: 10px 12px;
}

.activity-points-dialog__rows small {
  color: #7b5a69;
  font-size: 0.84rem;
  font-weight: 600;
}

.activity-points-dialog__tag {
  justify-self: start;
  border: 1px solid #d6d1dc;
  border-radius: 999px;
  background: #f1f0f3;
  color: #5b5563;
  font-size: 0.8rem;
  font-weight: 800;
  padding: 1px 9px;
  white-space: nowrap;
}

.activity-points-dialog__tag.is-plus {
  border-color: #bfd8cb;
  background: #f0faf4;
  color: #22614c;
}

.activity-points-dialog__tag.is-skip {
  border-color: #e3c3d1;
  background: #fbf1f5;
  color: #8a3459;
}

.activity-points-dialog__actions {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}

@media (max-width: 560px) {
  .activity-points__stats {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .activity-points-backdrop {
    padding: 12px;
  }

  .activity-points-dialog__actions {
    flex-direction: column-reverse;
    align-items: stretch;
  }
}
</style>
