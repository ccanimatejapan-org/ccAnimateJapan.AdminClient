<script setup>
import { computed } from 'vue'
import OrderStatusChip from '@/modules/order/components/OrderStatusChip.vue'
import ActionIcon from '@/shared/components/ActionIcon.vue'
import {
  formatOrderDiscount,
  getActivityPointStatusLabel,
  getLineNotificationActionLabel,
  getOrderCouponName,
  getOrderDiscountLabel,
  hasOrderDiscount,
  isLineNotificationStatus,
} from '@/modules/order/utils/orderDisplay'
import {
  ORDER_PROGRESS_STEPS,
  getOrderProgress,
  getOrderStatusLabel,
  getPaymentStatusLabel,
  getShippingPaymentStatusLabel,
} from '@/modules/order/utils/orderStatuses'
import { formatCurrency } from '@/shared/utils/format'
import { toDisplayDateTime } from '@/modules/activity/utils/activityMapper'

// 訂單明細內容（放在 DetailDrawer 裡；寬螢幕排在列表旁、較窄時從右側滑出）。
// 只負責顯示與發出事件，寄信 / LINE / PDF / 編輯的實際動作由頁面處理。
const props = defineProps({
  order: {
    type: Object,
    required: true,
  },
  downloadingOrderId: {
    type: [Number, String],
    default: null,
  },
  sendingConfirmationOrderId: {
    type: [Number, String],
    default: null,
  },
  sendingLineOrderId: {
    type: [Number, String],
    default: null,
  },
  isSendingConfirmationEmail: {
    type: Boolean,
    default: false,
  },
  isSendingLineNotification: {
    type: Boolean,
    default: false,
  },
  isLoading: {
    type: Boolean,
    default: false,
  },
})

defineEmits(['edit', 'download', 'send-email', 'send-line'])

const progress = computed(() => getOrderProgress(props.order.orderStatus))
const progressLabel = computed(() =>
  progress.value.isCanceled
    ? '訂單已取消'
    : progress.value.current
      ? `第 ${progress.value.current} / ${progress.value.total} 步：${getOrderStatusLabel(props.order.orderStatus)}`
      : getOrderStatusLabel(props.order.orderStatus),
)

const isDownloading = computed(() => String(props.downloadingOrderId) === String(props.order.id))
const isSendingEmail = computed(() => String(props.sendingConfirmationOrderId) === String(props.order.id))
const lineLabel = computed(() => getLineNotificationActionLabel(props.order, props.sendingLineOrderId))
const emailLabel = computed(() => (isSendingEmail.value ? '寄送中…' : '寄確認信'))
const downloadLabel = computed(() => (isDownloading.value ? '下載中…' : '下載 PDF'))

const isSendingLine = computed(() => String(props.sendingLineOrderId) === String(props.order.id))
const hasLineAccount = computed(() => Boolean(String(props.order.memberLineUserId || '').trim()))
const showEmailAction = computed(() => !props.isSendingConfirmationEmail || isSendingEmail.value)
// 只有狀態 1、2、6 可以發 LINE（isLineNotificationStatus），其他狀態與沒綁 LINE 都不顯示按鈕
const showLineAction = computed(
  () =>
    hasLineAccount.value
    && isLineNotificationStatus(props.order)
    && (!props.isSendingLineNotification || isSendingLine.value),
)

// 金額拆解：有補運費或用了券才列出各項，總額一律用後端的 grandTotal（＝商品小計 − 折抵 + 補運費）。
const hasDiscount = computed(() => hasOrderDiscount(props.order))
const showBreakdown = computed(() => props.order.shippingFee > 0 || hasDiscount.value)
const couponFieldLabel = computed(() => {
  const couponName = getOrderCouponName(props.order)
  if (!couponName) return '已退回給顧客'
  return props.order.memberCouponId ? `${couponName}（#${props.order.memberCouponId}）` : couponName
})
// 本活動點數（這位會員在這個活動的狀態）；沒發過不顯示
const activityPointLabel = computed(() => getActivityPointStatusLabel(props.order))
</script>

<template>
  <div class="order-detail" :aria-busy="isLoading">
    <!-- 只放圖示；名稱與進行中狀態放在 title（滑過提示）與 aria-label（螢幕報讀）。
         按不了的按鈕不顯示：沒綁 LINE、或訂單狀態不是 1、2、6 就沒有 LINE 通知；別筆正在寄信 / 發 LINE 時先藏起來，
         這一筆自己在寄送中則保留（顯示閃爍的進行中狀態）。 -->
    <div class="order-detail__actions">
      <button
        type="button"
        class="order-detail__action order-detail__action--primary"
        title="編輯訂單"
        aria-label="編輯訂單"
        @click="$emit('edit')"
      >
        <ActionIcon name="edit" />
      </button>
      <button
        v-if="showEmailAction"
        type="button"
        class="order-detail__action"
        :title="emailLabel"
        :aria-label="emailLabel"
        :aria-busy="isSendingEmail"
        :disabled="isSendingConfirmationEmail"
        @click="$emit('send-email')"
      >
        <ActionIcon name="mail" />
      </button>
      <!-- 獨立於確認信：只推播 LINE 通知卡片，不改動訂單狀態 -->
      <button
        v-if="showLineAction"
        type="button"
        class="order-detail__action order-detail__action--line"
        :title="lineLabel"
        :aria-label="lineLabel"
        :aria-busy="isSendingLine"
        :disabled="isSendingLineNotification"
        @click="$emit('send-line')"
      >
        <ActionIcon name="line" />
      </button>
      <button
        type="button"
        class="order-detail__action"
        :title="downloadLabel"
        :aria-label="downloadLabel"
        :aria-busy="isDownloading"
        :disabled="isDownloading"
        @click="$emit('download')"
      >
        <ActionIcon name="download" />
      </button>
    </div>

    <div class="order-detail__progress" :class="{ 'is-canceled': progress.isCanceled }">
      <ol class="order-detail__steps" :aria-label="`訂單進度：${progressLabel}`">
        <li
          v-for="(step, index) in ORDER_PROGRESS_STEPS"
          :key="step.value"
          :class="{ 'is-done': !progress.isCanceled && index < progress.current }"
          :title="step.label"
        />
      </ol>
      <p>
        {{ progressLabel }}
        <span class="order-detail__payment">・付款：{{ getPaymentStatusLabel(order.paymentStatus) }}</span>
      </p>
    </div>

    <dl class="order-detail__fields">
      <dt>訂購人</dt>
      <dd>{{ order.subscriberName || '-' }}</dd>
      <dt>LINE 名稱</dt>
      <dd>{{ order.memberDisplayName || '-' }}</dd>
      <dt>Email</dt>
      <dd>{{ order.subscriberEmail || '-' }}</dd>
      <dt>帳號後五碼</dt>
      <dd>{{ order.subscriberBank || '-' }}</dd>
      <dt>配送方式</dt>
      <dd>{{ order.deliveryType?.name || '-' }}</dd>
      <dt>收件電話</dt>
      <dd>{{ order.recipientPhone || '-' }}</dd>
      <dt>收件地址</dt>
      <dd>{{ order.address || '-' }}</dd>
      <dt>訂單狀態</dt>
      <dd><OrderStatusChip :status="order.orderStatus" /></dd>
      <dt>建立時間</dt>
      <dd>{{ toDisplayDateTime(order.createdAt) }}</dd>
      <template v-if="order.shippingFee > 0">
        <dt>自行補運費</dt>
        <dd>{{ getShippingPaymentStatusLabel(order.shippingPaymentStatus) }}（{{ formatCurrency(order.shippingFee) }}）</dd>
      </template>
      <template v-if="hasDiscount">
        <dt>優惠券</dt>
        <dd>{{ couponFieldLabel }}</dd>
      </template>
      <template v-if="activityPointLabel">
        <dt>點數</dt>
        <dd>{{ activityPointLabel }}</dd>
      </template>
    </dl>

    <div class="order-detail__items">
      <div v-for="(item, index) in order.items || []" :key="`${item.productId}-${index}`" class="order-detail__item">
        <img :src="item.imageUrl || '/cc-admin-mark.svg'" alt="" />
        <div>
          <strong>{{ item.name || `#${item.productId}` }}</strong>
          <span>{{ item.amount }} × {{ formatCurrency(item.price) }}</span>
          <small v-if="item.info">商品備註 / 規格：{{ item.info }}</small>
        </div>
        <b>{{ formatCurrency(item.subTotal) }}</b>
      </div>
      <p v-if="!(order.items || []).length" class="order-detail__empty">沒有商品</p>
    </div>

    <div class="order-detail__total">
      <div v-if="showBreakdown" class="order-detail__breakdown">
        <span>商品小計 {{ formatCurrency(order.total) }}</span>
        <span v-if="hasDiscount" class="order-detail__discount">
          {{ getOrderDiscountLabel(order) }} {{ formatOrderDiscount(order) }}
        </span>
        <span v-if="order.shippingFee > 0">補運費 {{ formatCurrency(order.shippingFee) }}</span>
      </div>
      <div class="order-detail__grand" aria-label="訂單總額">
        <span>訂單總額</span>
        <strong>{{ formatCurrency(order.grandTotal) }}</strong>
      </div>
    </div>
  </div>
</template>

<style scoped>
.order-detail {
  display: grid;
  gap: 18px;
}

.order-detail[aria-busy='true'] {
  opacity: 0.6;
}

.order-detail__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.order-detail__action {
  display: inline-grid;
  width: 40px;
  height: 40px;
  place-items: center;
  border: 1px solid #e3c8a8;
  border-radius: 10px;
  background: #ffffff;
  color: #6f4313;
  cursor: pointer;
  padding: 0;
}

/* 進行中（寄送 / 下載）：圖示輕輕閃爍 */
.order-detail__action[aria-busy='true'] svg {
  animation: order-detail-busy 900ms ease-in-out infinite alternate;
}

@keyframes order-detail-busy {
  to {
    opacity: 0.35;
  }
}

.order-detail__action:hover:not(:disabled) {
  border-color: #c48445;
  background: #fff7ed;
}

.order-detail__action:focus-visible {
  outline: 2px solid #c48445;
  outline-offset: 2px;
}

.order-detail__action:disabled {
  cursor: not-allowed;
  opacity: 0.5;
}

.order-detail__action--primary {
  border-color: #c48445;
  background: #c48445;
  color: #ffffff;
}

.order-detail__action--primary:hover:not(:disabled) {
  border-color: #a86b33;
  background: #a86b33;
}

.order-detail__action--line {
  border-color: #9fdcb8;
  color: #04893b;
}

.order-detail__action--line:hover:not(:disabled) {
  border-color: #06c755;
  background: #effbf3;
}

.order-detail__action svg {
  width: 18px;
  height: 18px;
  flex: 0 0 auto;
  fill: none;
  stroke: currentColor;
  stroke-linecap: round;
  stroke-linejoin: round;
  stroke-width: 2;
}

.order-detail__progress {
  display: grid;
  gap: 8px;
}

.order-detail__steps {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  gap: 4px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.order-detail__steps li {
  height: 6px;
  border-radius: 999px;
  background: #eee4da;
}

.order-detail__steps li.is-done {
  background: #c48445;
}

.order-detail__progress p {
  margin: 0;
  color: #5b514a;
  font-size: 0.86rem;
  font-weight: 800;
}

.order-detail__progress.is-canceled p {
  color: #86918c;
}

.order-detail__payment {
  color: #7a6d63;
  font-weight: 700;
}

.order-detail__fields {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  gap: 8px 16px;
  margin: 0;
}

.order-detail__fields dt {
  color: #8a6c61;
  font-size: 0.82rem;
  font-weight: 800;
  line-height: 1.6;
  white-space: nowrap;
}

.order-detail__fields dd {
  margin: 0;
  color: #25352f;
  line-height: 1.6;
  overflow-wrap: anywhere;
}

.order-detail__items {
  display: grid;
  gap: 8px;
  border-top: 1px solid #f0e5dc;
  padding-top: 14px;
}

.order-detail__item {
  display: grid;
  grid-template-columns: 44px minmax(0, 1fr) auto;
  align-items: center;
  gap: 10px;
}

.order-detail__item img {
  width: 44px;
  height: 44px;
  border-radius: 8px;
  object-fit: cover;
}

.order-detail__item div {
  display: grid;
  min-width: 0;
  gap: 2px;
}

.order-detail__item strong {
  overflow-wrap: anywhere;
  font-size: 0.9rem;
}

.order-detail__item span {
  color: #59665f;
  font-size: 0.84rem;
  font-variant-numeric: tabular-nums;
}

.order-detail__item small {
  color: #7a6257;
  font-size: 0.8rem;
  line-height: 1.45;
  overflow-wrap: anywhere;
}

.order-detail__item b {
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.order-detail__empty {
  margin: 0;
  color: #7a6d63;
  font-size: 0.86rem;
}

.order-detail__total {
  display: grid;
  gap: 6px;
  border-top: 1px solid #f0e5dc;
  padding-top: 14px;
}

.order-detail__breakdown {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 4px 14px;
  color: #7a6257;
  font-size: 0.82rem;
  font-weight: 700;
}

.order-detail__discount {
  color: #b3263a;
}

.order-detail__grand {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 16px;
  color: #8a5b24;
  font-weight: 800;
}

.order-detail__grand strong {
  color: #25352f;
  font-size: 1.35rem;
  font-variant-numeric: tabular-nums;
}

@media (prefers-reduced-motion: reduce) {
  .order-detail__action[aria-busy='true'] svg {
    animation: none;
  }
}
</style>
