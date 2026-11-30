<script setup>
import { computed } from 'vue'
import OrderStatusChip from '@/modules/order/components/OrderStatusChip.vue'
import { formatOrderNumber } from '@/modules/order/utils/orderDisplay'
import { recentOrderRoute } from '@/modules/dashboard/utils/dashboardSummary'
import { ROUTE_NAMES } from '@/shared/constants/routes'
import { formatCurrency, formatDateTime } from '@/shared/utils/format'

// 首頁右欄「兩週內的訂單」：下單日（台灣日期）在今天前後 7 天內的訂單，加上全部未處理（狀態 1）的訂單。
// 後端已排好順序（未處理在前並標註，其餘依下單時間由新到舊），這裡照順序列出，點了直接打開那筆訂單明細。
const props = defineProps({
  orders: {
    type: Array,
    default: () => [],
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

const unprocessedCount = computed(() => props.orders.filter((order) => order.isUnprocessed).length)
</script>

<template>
  <section class="dash-card dash-card--orders" aria-labelledby="dashboard-recent-orders-title">
    <div class="dash-card__head">
      <h2 id="dashboard-recent-orders-title">兩週內的訂單</h2>
      <span v-if="isLoaded && unprocessedCount" class="recent-orders-unprocessed">{{ unprocessedCount }} 筆未處理</span>
      <RouterLink class="dash-card__more" :to="{ name: ROUTE_NAMES.ORDERS }">到訂單頁 →</RouterLink>
    </div>

    <p v-if="!isLoaded && loadError" class="dash-card__empty dash-card__empty--error" role="alert">
      訂單載入失敗：{{ loadError }}
    </p>
    <p v-else-if="!isLoaded" class="dash-card__empty" aria-live="polite">載入中…</p>
    <p v-else-if="orders.length === 0" class="dash-card__empty">前後 7 天內沒有訂單，也沒有未處理訂單。</p>

    <ul v-else class="recent-orders dash-card__scroll">
      <li v-for="order in orders" :key="order.id">
        <RouterLink
          class="recent-order"
          :class="{ 'recent-order--unprocessed': order.isUnprocessed }"
          :to="recentOrderRoute(order)"
        >
          <span class="recent-order__row">
            <span class="recent-order__no">{{ formatOrderNumber(order) }}</span>
            <span class="recent-order__name">{{ order.subscriberName || '（未填姓名）' }}</span>
            <span class="recent-order__total">{{ formatCurrency(order.grandTotal) }}</span>
          </span>
          <span class="recent-order__row recent-order__row--sub">
            <span v-if="order.isUnprocessed" class="recent-order__badge">未處理</span>
            <OrderStatusChip v-else class="recent-order__status" :status="order.orderStatus" />
            <span class="recent-order__activity">{{
              order.activityName || (order.activityId ? `活動 #${order.activityId}` : '未指定活動')
            }}</span>
            <span class="recent-order__time">{{ formatDateTime(order.createdAt) }}</span>
          </span>
        </RouterLink>
      </li>
    </ul>
  </section>
</template>

<style scoped lang="scss" src="../styles/dashboard-card.scss"></style>

<style scoped lang="scss">
.recent-orders-unprocessed {
  border-radius: 999px;
  background: #fff4e6;
  color: #824b0d;
  font-size: 0.8rem;
  font-variant-numeric: tabular-nums;
  font-weight: 600;
  padding: 2px 9px;
}

.recent-orders {
  display: grid;
  align-content: start;
  margin: 0;
  list-style: none;
  padding: 0;
}

.recent-orders li + li {
  border-top: 1px solid #edf1ee;
}

.recent-order {
  display: grid;
  gap: 4px;
  border-left: 3px solid transparent;
  color: #13201c;
  padding: 10px 18px 10px 15px;
  text-decoration: none;
}

/* 未處理：左側橘色條＋淡橘底，排在最前面 */
.recent-order--unprocessed {
  border-left-color: #c48445;
  background: #fffaf3;
}

.recent-order:hover {
  background: #fbf6ef;
}

.recent-order:focus-visible {
  outline: 2px solid #c48445;
  outline-offset: -2px;
}

.recent-order__row {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  align-items: center;
  gap: 10px;
}

.recent-order__no {
  color: #4a5852;
  font-family: ui-monospace, 'Cascadia Mono', Consolas, monospace;
  font-size: 0.84rem;
  font-weight: 500;
}

.recent-order__name,
.recent-order__activity {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.recent-order__name {
  color: #33433c;
  font-size: 0.9rem;
  font-weight: 600;
}

.recent-order__total {
  color: #824b0d;
  font-size: 0.88rem;
  font-variant-numeric: tabular-nums;
  font-weight: 600;
}

.recent-order__badge {
  border-radius: 999px;
  background: #c48445;
  color: #ffffff;
  font-size: 0.76rem;
  font-weight: 700;
  line-height: 1.2;
  padding: 3px 9px;
  white-space: nowrap;
}

.recent-order__status {
  min-height: 22px;
  font-size: 0.76rem;
  padding: 1px 8px;
}

.recent-order__activity,
.recent-order__time {
  color: #7a8781;
  font-size: 0.8rem;
}

.recent-order__time {
  font-variant-numeric: tabular-nums;
}
</style>
