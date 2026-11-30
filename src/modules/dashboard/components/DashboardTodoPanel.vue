<script setup>
import { computed } from 'vue'
import {
  arrivalActivityOrdersRoute,
  buildActivityPrimaryAction,
  buildActivityTodoItems,
  buildArrivalActivityChips,
  buildDashboardTotals,
  describeActivityMeta,
  formatShippingPeriod,
} from '@/modules/dashboard/utils/dashboardSummary'
import { toActivityPreOrderText } from '@/modules/activity/utils/activityMapper'
import { ROUTE_NAMES } from '@/shared/constants/routes'

// 首頁「今日待辦」：上方四張數字卡（只放要動手的事），下方左欄「需要處理的活動」與「即將到貨的訂單」、右欄由 aside slot 放兩週內的訂單。
// 寬螢幕時整頁不捲動，每張卡片的清單各自在卡片內捲動（全部列出，不截斷）。
const props = defineProps({
  summary: {
    type: Object,
    required: true,
  },
  isLoaded: {
    type: Boolean,
    default: false,
  },
  loadError: {
    type: String,
    default: '',
  },
})

const totals = computed(() => buildDashboardTotals(props.summary))
const activityRows = computed(() =>
  props.summary.activities
    .map((activity) => ({
      ...activity,
      meta: describeActivityMeta(activity),
      items: buildActivityTodoItems(activity),
      action: buildActivityPrimaryAction(activity),
    }))
    .filter((activity) => activity.items.length > 0),
)

// 即將到貨的訂單（以活動為單位）：今天在官方出貨期間內、有有效訂單（後端篩好、依出貨期間結束日排序）
const arrivalRows = computed(() =>
  (props.summary.arrivalActivities || []).map((activity) => {
    const period = formatShippingPeriod(activity)
    return {
      ...activity,
      meta: [toActivityPreOrderText(activity.isPreOrder), period && `出貨期間 ${period}`].filter(Boolean).join(' · '),
      chips: buildArrivalActivityChips(activity),
      to: arrivalActivityOrdersRoute(activity),
    }
  }),
)

// 主要動作按鈕依目的地上色：去庫存用庫存綠，其餘（訂單頁）用訂單橘
const getActionTone = (action) => (action?.to?.name === ROUTE_NAMES.INVENTORY ? 'inventory' : 'orders')
</script>

<template>
  <div class="todo-layout">
    <div class="todo-totals">
      <RouterLink
        v-for="total in totals"
        :key="total.key"
        class="todo-total"
        :class="{ 'todo-total--zero': isLoaded && total.count === 0 }"
        :style="{ '--todo-accent': total.accent }"
        :to="total.to"
      >
        <span class="todo-total__label">{{ total.label }}</span>
        <span class="todo-total__count">{{ isLoaded ? total.count : '–' }}</span>
      </RouterLink>
    </div>

    <div class="todo-columns">
      <div class="todo-main">
        <section class="dash-card dash-card--activity" aria-labelledby="dashboard-todo-activities-title">
          <div class="dash-card__head">
            <h2 id="dashboard-todo-activities-title">需要處理的活動</h2>
            <span v-if="loadError && isLoaded" class="todo-stale">數字可能不是最新</span>
          </div>

          <p v-if="!isLoaded && loadError" class="dash-card__empty dash-card__empty--error" role="alert">
            待辦資料載入失敗：{{ loadError }}
          </p>
          <p v-else-if="!isLoaded" class="dash-card__empty" aria-live="polite">待辦資料載入中…</p>
          <p v-else-if="activityRows.length === 0" class="dash-card__empty">目前沒有需要處理的活動。</p>

          <ul v-else class="todo-activities dash-card__scroll">
            <li v-for="activity in activityRows" :key="activity.activityId" class="todo-activity">
              <div class="todo-activity__info">
                <strong class="todo-activity__name">{{ activity.activityName }}</strong>
                <span class="todo-activity__meta">{{ activity.meta }}</span>
              </div>
              <div class="todo-activity__items">
                <RouterLink
                  v-for="item in activity.items"
                  :key="item.key"
                  class="todo-chip"
                  :class="`todo-chip--${item.tone}`"
                  :to="item.to"
                >
                  {{ item.label }}
                </RouterLink>
              </div>
              <RouterLink
                v-if="activity.action"
                class="todo-action"
                :class="`todo-action--${getActionTone(activity.action)}`"
                :to="activity.action.to"
                :aria-label="`${activity.activityName}：${activity.action.label}`"
              >
                {{ activity.action.label }} →
              </RouterLink>
            </li>
          </ul>
        </section>

        <section class="dash-card dash-card--arrival" aria-labelledby="dashboard-arrival-activities-title">
          <div class="dash-card__head">
            <h2 id="dashboard-arrival-activities-title">即將到貨的訂單</h2>
            <span v-if="isLoaded && arrivalRows.length" class="dash-card__note">{{ arrivalRows.length }} 個活動</span>
          </div>

          <p v-if="!isLoaded && loadError" class="dash-card__empty dash-card__empty--error" role="alert">
            資料載入失敗：{{ loadError }}
          </p>
          <p v-else-if="!isLoaded" class="dash-card__empty" aria-live="polite">資料載入中…</p>
          <p v-else-if="arrivalRows.length === 0" class="dash-card__empty">今天沒有在官方出貨期間內、且有有效訂單的活動。</p>

          <ul v-else class="todo-activities dash-card__scroll">
            <li v-for="activity in arrivalRows" :key="activity.activityId" class="todo-activity">
              <div class="todo-activity__info">
                <strong class="todo-activity__name">{{ activity.activityName }}</strong>
                <span class="todo-activity__meta">{{ activity.meta }}</span>
              </div>
              <div class="todo-activity__items">
                <RouterLink
                  v-for="chip in activity.chips"
                  :key="chip.key"
                  class="todo-chip"
                  :class="`todo-chip--${chip.tone}`"
                  :to="activity.to"
                >
                  {{ chip.label }}
                </RouterLink>
              </div>
              <RouterLink
                class="todo-action todo-action--orders"
                :to="activity.to"
                :aria-label="`${activity.activityName}：看訂單`"
              >
                看訂單 →
              </RouterLink>
            </li>
          </ul>
        </section>
      </div>

      <slot name="aside" />
    </div>
  </div>
</template>

<style scoped lang="scss" src="../styles/dashboard-card.scss"></style>

<style scoped lang="scss">
/* 寬螢幕：高度由 DashboardPage 給（填滿視窗），數字卡固定高、下方兩欄吃剩下的高度 */
.todo-layout {
  display: grid;
  min-height: 0;
  grid-template-rows: auto minmax(0, 1fr);
  gap: 16px;
}

/* ---------- 數字卡 ---------- */

.todo-totals {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12px;
}

.todo-total {
  --todo-accent: #c48445;
  display: grid;
  gap: 4px;
  border: 1px solid #d6dfd9;
  border-top: 3px solid var(--todo-accent);
  border-radius: 12px;
  background: #ffffff;
  color: #13201c;
  padding: 14px 16px;
  text-decoration: none;
  transition:
    border-color 160ms ease,
    box-shadow 160ms ease;
}

.todo-total:hover {
  border-color: color-mix(in srgb, var(--todo-accent) 45%, #d6dfd9);
  border-top-color: var(--todo-accent);
  box-shadow: 0 8px 20px rgb(23 33 29 / 8%);
}

.todo-total:focus-visible {
  outline: 2px solid var(--todo-accent);
  outline-offset: 2px;
}

.todo-total__label {
  color: #6b7871;
  font-size: 0.86rem;
  font-weight: 500;
}

.todo-total__count {
  color: #33433c;
  font-size: 1.75rem;
  font-variant-numeric: tabular-nums;
  font-weight: 700;
  line-height: 1.1;
}

.todo-total--zero .todo-total__count {
  color: #b3bdb8;
}

/* ---------- 下方兩欄 ---------- */

.todo-columns {
  display: grid;
  min-height: 0;
  grid-template-columns: minmax(0, 1.6fr) minmax(0, 1fr);
  align-items: stretch;
  gap: 16px;
}

/* 左欄兩張卡片各佔一半高度，清單在卡片內捲動 */
.todo-main {
  display: grid;
  min-width: 0;
  min-height: 0;
  grid-template-rows: minmax(0, 1fr) minmax(0, 1fr);
  gap: 16px;
}

.todo-stale {
  color: #9a5b12;
  font-size: 0.82rem;
  font-weight: 500;
}

.todo-activities {
  display: grid;
  margin: 0;
  list-style: none;
  padding: 0;
}

.todo-activity {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto auto;
  align-items: center;
  gap: 8px 16px;
  padding: 12px 18px;
}

.todo-activity + .todo-activity {
  border-top: 1px solid #edf1ee;
}

.todo-activity__info {
  display: grid;
  min-width: 0;
  gap: 2px;
}

.todo-activity__name {
  overflow: hidden;
  color: #33433c;
  font-weight: 600;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.todo-activity__meta {
  color: #7a8781;
  font-size: 0.82rem;
}

.todo-activity__items {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 6px;
}

.todo-chip {
  border: 1px solid transparent;
  border-radius: 999px;
  font-size: 0.8rem;
  font-weight: 600;
  padding: 4px 10px;
  text-decoration: none;
  white-space: nowrap;
}

.todo-chip:focus-visible {
  outline: 2px solid currentColor;
  outline-offset: 2px;
}

.todo-chip--orders {
  background: #fff4e6;
  color: #824b0d;
}

.todo-chip--orders:hover {
  border-color: #c48445;
}

.todo-chip--waiting {
  background: #fff3dc;
  color: #9a5b12;
}

.todo-chip--waiting:hover {
  border-color: #9a5b12;
}

.todo-chip--inventory {
  background: #eaf6f1;
  color: #1f6154;
}

.todo-chip--inventory:hover {
  border-color: #277867;
}

.todo-chip--warning {
  background: #fdecec;
  color: #a2333c;
}

.todo-chip--warning:hover {
  border-color: #b84d55;
}

.todo-action {
  --action-accent: #c48445;
  --action-text: #824b0d;
  display: inline-flex;
  min-height: 34px;
  align-items: center;
  border: 1px solid color-mix(in srgb, var(--action-accent) 55%, #ffffff);
  border-radius: 8px;
  background: #ffffff;
  color: var(--action-text);
  font-size: 0.86rem;
  font-weight: 600;
  padding: 0 12px;
  text-decoration: none;
  white-space: nowrap;
}

.todo-action:hover {
  border-color: var(--action-accent);
  background: var(--action-accent);
  color: #ffffff;
}

.todo-action:focus-visible {
  outline: 2px solid var(--action-accent);
  outline-offset: 2px;
}

.todo-action--inventory {
  --action-accent: #277867;
  --action-text: #1f6154;
}

/* 窄螢幕兩欄改上下排：回到整頁捲動，各卡片清單限制高度（見 dashboard-card.scss） */
@media (max-width: 1100px) {
  .todo-columns,
  .todo-main {
    grid-template-columns: minmax(0, 1fr);
    grid-template-rows: none;
  }
}

@media (max-width: 860px) {
  .todo-totals {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 640px) {
  .todo-activity {
    grid-template-columns: minmax(0, 1fr) auto;
  }

  .todo-activity__items {
    grid-column: 1 / -1;
    grid-row: 2;
    justify-content: flex-start;
  }
}
</style>
