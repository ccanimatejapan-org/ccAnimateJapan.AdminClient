<script setup>
import { ref, watch } from 'vue'
import AppButton from '@/shared/components/AppButton.vue'
import IconActionButton from '@/shared/components/IconActionButton.vue'
import IconButton from '@/shared/components/IconButton.vue'
import MessageBlock from '@/shared/components/MessageBlock.vue'
import { getCustomerDisplayName, getCustomerStatusLabel } from '@/modules/customer/utils/customerFilters'
import { BIRTHDAY_MIN_DATE, validateCustomerBirthday } from '@/modules/customer/utils/customerBirthday'
import OrderStatusChip from '@/modules/order/components/OrderStatusChip.vue'
import {
  COUPON_STATUS,
  formatCouponUsedOrder,
  formatTaiwanDate,
  getCouponStatusLabel,
  getTaiwanDateString,
} from '@/modules/coupon/utils/couponDisplay'
import { formatPointDelta, getPointLedgerDetail, getPointLedgerTitle } from '@/modules/customer/utils/customerPoints'
import {
  formatCustomerInviteCode,
  formatCustomerInviteCount,
  formatCustomerInviter,
} from '@/modules/customer/utils/customerInvite'

const props = defineProps({
  // 顧客詳情＋點數（useCustomers 併進來的 points / pointsError）
  detail: { type: Object, default: null },
  // 詳情最上面的成功訊息（例如從這裡發券、調整點數後的結果）
  notice: { type: String, default: '' },
  formatDateTime: { type: Function, required: true },
  formatCurrency: { type: Function, required: true },
  // (customerId, birthday) => Promise<string>：回錯誤訊息，成功回 ''。沒給就不顯示「修改」。
  saveBirthday: { type: Function, default: null },
})

// view-invites(memberId)：「邀請到的朋友 → 查看」，由頁面導到「優惠券與點數 › 邀請好友」只看這位邀請人。
defineEmits(['close', 'open-order', 'issue-coupon', 'adjust-points', 'view-invites'])

// 生日：顧客在前台只能填一次，填錯由後台在這裡改（可清空）。
const isEditingBirthday = ref(false)
const birthdayInput = ref('')
const birthdayInputEl = ref(null)
const birthdayError = ref('')
const isSavingBirthday = ref(false)
const birthdayMax = ref(getTaiwanDateString())

const startBirthdayEdit = () => {
  birthdayInput.value = props.detail?.profile?.birthday || ''
  birthdayError.value = ''
  birthdayMax.value = getTaiwanDateString()
  isEditingBirthday.value = true
}

const cancelBirthdayEdit = () => {
  isEditingBirthday.value = false
  birthdayError.value = ''
}

const submitBirthday = async () => {
  const customerId = props.detail?.profile?.id
  if (!customerId || isSavingBirthday.value || !props.saveBirthday) return
  // 日期沒打完整時瀏覽器給的值是空字串，不擋的話會被當成「清除生日」送出
  if (birthdayInputEl.value?.validity?.badInput) {
    birthdayError.value = '日期沒有填完整；要清除生日請把欄位清空'
    return
  }
  birthdayError.value = validateCustomerBirthday(birthdayInput.value)
  if (birthdayError.value) return

  isSavingBirthday.value = true
  try {
    birthdayError.value = await props.saveBirthday(customerId, birthdayInput.value.trim())
    if (!birthdayError.value) isEditingBirthday.value = false
  } finally {
    isSavingBirthday.value = false
  }
}

// 換了一位顧客就收起編輯
watch(
  () => props.detail?.profile?.id,
  () => cancelBirthdayEdit(),
)

const getCouponNote = (coupon) => {
  if (coupon.status === COUPON_STATUS.USED) return formatCouponUsedOrder(coupon)
  const expiry = formatTaiwanDate(coupon.expiresAt)
  return expiry ? `${expiry} 到期` : ''
}
</script>

<template>
  <div class="modal-backdrop" @wheel.stop>
    <section class="customer-detail-dialog" role="dialog" aria-modal="true" aria-labelledby="customer-detail-title">
      <div class="customer-detail-heading">
        <div class="customer-detail-title">
          <img class="customer-detail-avatar" :src="detail?.profile?.pictureUrl || '/cc-admin-mark.svg'" alt="" />
          <div>
            <p class="section-eyebrow">Customer #{{ detail?.profile?.id }}</p>
            <h2 id="customer-detail-title">{{ getCustomerDisplayName(detail?.profile) }}</h2>
            <span class="customer-status-badge" :class="{ 'is-deleted': detail?.profile?.isDelete }">
              {{ getCustomerStatusLabel(detail?.profile?.isDelete) }}
            </span>
          </div>
        </div>
        <IconButton variant="soft-close" aria-label="關閉" @click="$emit('close')" />
      </div>

      <div class="customer-detail-body">
      <MessageBlock v-if="notice" tone="success" module="customers" role="status">{{ notice }}</MessageBlock>
      <dl class="customer-stat-grid">
        <div>
          <dt>訂單數</dt>
          <dd>{{ detail?.profile?.orderCount || 0 }}</dd>
        </div>
        <div>
          <dt title="商品小計 − 優惠券折抵 ＋ 補運費，不含已取消訂單">累計消費</dt>
          <dd>{{ formatCurrency(detail?.profile?.totalSpent) }}</dd>
        </div>
        <div class="is-coupon">
          <dt>可用優惠券</dt>
          <dd>{{ detail?.usableCouponCount || 0 }} 張</dd>
        </div>
        <div class="is-coupon">
          <dt>點數</dt>
          <dd>{{ detail?.points ? `${detail.points.balance} 點` : '—' }}</dd>
        </div>
        <div>
          <dt>最近下單</dt>
          <dd>{{ formatDateTime(detail?.profile?.lastOrderedAt) }}</dd>
        </div>
        <div>
          <dt>加入時間</dt>
          <dd>{{ formatDateTime(detail?.profile?.createdAt) }}</dd>
        </div>
      </dl>

      <section>
        <h3>聯絡資料</h3>
        <p class="customer-line-note">
          這些資料由顧客自行維護，後台僅能停用或恢復帳號；生日顧客只能填一次，填錯可以在這裡修改。
        </p>
        <dl class="customer-contact-grid">
          <div>
            <dt>LINE 顯示名稱</dt>
            <dd>{{ detail?.profile?.displayName || '—' }}</dd>
          </div>
          <div>
            <dt>姓名</dt>
            <dd>{{ detail?.profile?.name || '—' }}</dd>
          </div>
          <div>
            <dt>Email</dt>
            <dd>{{ detail?.profile?.email || '—' }}</dd>
          </div>
          <div>
            <dt>電話</dt>
            <dd>{{ detail?.profile?.phone || '—' }}</dd>
          </div>
          <div class="customer-birthday">
            <dt>
              <span>生日</span>
              <button
                v-if="saveBirthday && !isEditingBirthday"
                class="customer-birthday__edit"
                type="button"
                @click="startBirthdayEdit"
              >
                修改
              </button>
            </dt>
            <dd v-if="!isEditingBirthday">{{ formatTaiwanDate(detail?.profile?.birthday) || '—' }}</dd>
            <dd v-else class="customer-birthday__form">
              <input
                ref="birthdayInputEl"
                v-model="birthdayInput"
                type="date"
                :min="BIRTHDAY_MIN_DATE"
                :max="birthdayMax"
                aria-label="生日"
                :disabled="isSavingBirthday"
              />
              <AppButton variant="primary" :disabled="isSavingBirthday" @click="submitBirthday">
                {{ isSavingBirthday ? '儲存中...' : '儲存' }}
              </AppButton>
              <AppButton :disabled="isSavingBirthday" @click="cancelBirthdayEdit">取消</AppButton>
              <small>留空儲存＝清除生日。</small>
              <MessageBlock v-if="birthdayError" class="customer-birthday__error" tone="error">{{ birthdayError }}</MessageBlock>
            </dd>
          </div>
        </dl>
      </section>

      <section>
        <h3>常用地址</h3>
        <MessageBlock v-if="!(detail?.addresses || []).length" tone="empty" module="customers">目前沒有常用地址</MessageBlock>
        <ul v-else class="customer-address-list">
          <li v-for="address in detail.addresses" :key="address.id">
            <strong>{{ address.addressName || address.deliveryTypeName || '地址' }}</strong>
            <span>{{ address.address || '—' }}</span>
            <em v-if="address.isDefault">預設</em>
          </li>
        </ul>
      </section>

      <section>
        <h3>近期訂單</h3>
        <MessageBlock v-if="!(detail?.orders || []).length" tone="empty" module="customers">目前沒有訂單</MessageBlock>
        <div v-else class="customer-order-list">
          <button
            v-for="order in detail.orders"
            :key="order.id"
            class="customer-order-row"
            type="button"
            @click="$emit('open-order', order)"
          >
            <span>#{{ order.id }}</span>
            <strong>{{ order.activityName || '—' }}</strong>
            <OrderStatusChip :status="order.orderStatus" />
            <b>{{ formatCurrency(order.grandTotal) }}</b>
          </button>
        </div>
      </section>

      <section>
        <div class="customer-section-heading">
          <h3>優惠券</h3>
          <IconActionButton
            icon="ticket"
            accent="#a8456f"
            :label="detail?.profile?.isDelete ? '已停用的顧客不能發券' : `發券給${getCustomerDisplayName(detail?.profile)}`"
            :disabled="Boolean(detail?.profile?.isDelete)"
            @click="$emit('issue-coupon', detail?.profile)"
          />
        </div>
        <MessageBlock v-if="!(detail?.coupons || []).length" tone="empty" module="customers">目前沒有優惠券</MessageBlock>
        <ul v-else class="customer-coupon-list">
          <li v-for="coupon in detail.coupons" :key="coupon.id">
            <span class="customer-coupon-status" :class="`is-${coupon.status}`">{{ getCouponStatusLabel(coupon.status) || '—' }}</span>
            <span class="customer-coupon-name">
              <strong>{{ coupon.couponTypeName }}</strong>
              <small>．{{ coupon.reason }}<template v-if="getCouponNote(coupon)">．{{ getCouponNote(coupon) }}</template></small>
            </span>
            <small>#{{ coupon.id }}</small>
          </li>
        </ul>
        <p v-if="(detail?.coupons || []).length >= 50" class="customer-line-note">
          最多列 50 張（可使用的排前面），全部的券請到「優惠券與點數 › 已發出的券」用會員編號 {{ detail?.profile?.id }} 篩選。
        </p>
      </section>

      <section>
        <div class="customer-section-heading">
          <h3>點數紀錄</h3>
          <IconActionButton
            icon="stampCard"
            accent="#a8456f"
            label="調整點數"
            :disabled="!detail?.points"
            @click="$emit('adjust-points', { profile: detail?.profile, balance: detail?.points?.balance ?? 0 })"
          />
        </div>
        <MessageBlock v-if="detail?.pointsError" tone="error">{{ detail.pointsError }}</MessageBlock>
        <MessageBlock v-else-if="!(detail?.points?.items || []).length" tone="empty" module="customers">目前沒有點數紀錄</MessageBlock>
        <ul v-else class="customer-point-list">
          <li v-for="entry in detail.points.items" :key="entry.id">
            <span class="customer-point-delta" :class="{ 'is-minus': entry.delta < 0, 'is-zero': entry.delta === 0 }">
              {{ formatPointDelta(entry.delta) }}
            </span>
            <span class="customer-coupon-name">
              <strong>{{ getPointLedgerTitle(entry) }}</strong>
              <small v-if="getPointLedgerDetail(entry)">．{{ getPointLedgerDetail(entry) }}</small>
            </span>
            <small>{{ formatTaiwanDate(entry.createdAt) }}</small>
          </li>
        </ul>
        <p v-if="(detail?.points?.totalCount || 0) > (detail?.points?.items || []).length" class="customer-line-note">
          只列最近 {{ detail.points.items.length }} 筆（共 {{ detail.points.totalCount }} 筆）。
        </p>
      </section>

      <section>
        <h3>邀請好友</h3>
        <dl class="customer-contact-grid customer-invite-grid">
          <div>
            <dt>邀請碼</dt>
            <dd :class="{ 'customer-invite-code': detail?.inviteCode }">{{ formatCustomerInviteCode(detail?.inviteCode) }}</dd>
          </div>
          <div>
            <dt>邀請人</dt>
            <dd>{{ formatCustomerInviter(detail?.invitedBy, formatTaiwanDate) || '沒有' }}</dd>
          </div>
          <div class="customer-invite-count">
            <dt>邀請到的朋友</dt>
            <dd>
              <span>{{ formatCustomerInviteCount(detail?.inviteCount) }}</span>
              <button
                v-if="detail?.inviteCount > 0"
                class="customer-birthday__edit"
                type="button"
                @click="$emit('view-invites', detail?.profile?.id)"
              >
                查看
              </button>
            </dd>
          </div>
        </dl>
      </section>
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
  overflow: hidden;
  overscroll-behavior: contain;
  background: rgb(36 22 14 / 46%);
  padding: 24px;
}
.customer-detail-dialog {
  display: grid;
  grid-template-rows: auto minmax(0, 1fr);
  width: min(100%, 760px);
  height: min(80vh, calc(100vh - 48px));
  max-height: min(80vh, calc(100vh - 48px));
  overflow: hidden;
  gap: 20px;
  border: 1px solid #d2b496;
  border-radius: 18px;
  background: linear-gradient(135deg, rgb(255 255 255 / 96%), rgb(255 248 220 / 98%)), #ffffff;
  box-shadow: 0 26px 76px rgb(92 56 32 / 22%);
  padding: 28px;
}
.customer-detail-body {
  display: grid;
  align-content: start;
  min-height: 0;
  overflow: auto;
  overscroll-behavior: contain;
  gap: 22px;
  padding-right: 4px;
  scrollbar-gutter: stable;
}
.customer-detail-heading {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 14px;
}
.customer-detail-title {
  display: flex;
  min-width: 0;
  align-items: center;
  gap: 14px;
}
.customer-detail-avatar {
  width: 64px;
  height: 64px;
  border: 1px solid #d2b496;
  border-radius: 16px;
  object-fit: cover;
}
.customer-detail-title h2 {
  margin: 0 0 8px;
  color: #1f1b14;
  font-size: 1.45rem;
  line-height: 1.25;
}
.section-eyebrow {
  margin: 0 0 4px;
  color: #7a5640;
  font-size: 0.76rem;
  font-weight: 800;
  text-transform: uppercase;
}
.customer-status-badge {
  display: inline-flex;
  min-height: 28px;
  align-items: center;
  border: 1px solid #d2b496;
  border-radius: 999px;
  background: #f4e9dc;
  color: #3d2618;
  font-size: 0.82rem;
  font-weight: 850;
  padding: 0 10px;
}
.customer-status-badge.is-deleted {
  border-color: #e7c5c7;
  background: #fff4f4;
  color: #9d3e46;
}
.customer-stat-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(120px, 1fr));
  gap: 12px;
  margin: 0;
}
.customer-stat-grid div {
  border: 1px solid #d2b496;
  border-radius: 12px;
  background: #faf5ef;
  padding: 12px;
}
/* 優惠券相關用優惠券模組的莓紅 */
.customer-stat-grid div.is-coupon {
  border-color: #e3c3d1;
  background: #fbf1f5;
}
.customer-stat-grid div.is-coupon dt {
  color: #8a3459;
}
.customer-stat-grid dt {
  color: #7a5640;
  font-size: 0.8rem;
  font-weight: 800;
}
.customer-stat-grid dd {
  margin: 6px 0 0;
  color: #1f1b14;
  font-size: 1.05rem;
  font-weight: 900;
}
.customer-detail-dialog section {
  display: grid;
  gap: 12px;
}
.customer-detail-dialog h3 {
  margin: 0;
  color: #3d2618;
  font-size: 1.02rem;
}
.customer-line-note {
  margin: 0;
  color: #7a5640;
  font-size: 0.9rem;
}
.customer-contact-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
  margin: 0;
}
.customer-contact-grid div {
  border: 1px solid #d2b496;
  border-radius: 12px;
  background: #faf5ef;
  padding: 12px;
}
.customer-contact-grid dt {
  color: #7a5640;
  font-size: 0.8rem;
  font-weight: 800;
}
.customer-contact-grid dd {
  margin: 6px 0 0;
  color: #1f1b14;
  font-size: 1.02rem;
  font-weight: 800;
  overflow-wrap: anywhere;
}
.customer-address-list {
  display: grid;
  gap: 8px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.customer-address-list li {
  display: grid;
  gap: 4px;
  border: 1px solid #d2b496;
  border-radius: 12px;
  background: #faf5ef;
  padding: 12px 14px;
}
.customer-address-list strong {
  color: #1f1b14;
}
.customer-address-list span {
  color: #5a4030;
}
.customer-address-list em {
  color: #277867;
  font-style: normal;
  font-weight: 800;
}
.customer-order-list {
  display: grid;
  gap: 8px;
}
.customer-order-row {
  display: grid;
  grid-template-columns: 72px minmax(0, 1fr) auto auto;
  align-items: center;
  gap: 12px;
  border: 1px solid #d2b496;
  border-radius: 12px;
  background: #faf5ef;
  color: inherit;
  padding: 12px 14px;
  text-align: left;
}
.customer-order-row:hover {
  border-color: #5c3820;
  background: #f4e9dc;
}
.customer-order-row b {
  color: #1f1b14;
}
.customer-birthday {
  grid-column: 1 / -1;
}
.customer-birthday dt {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.customer-birthday__edit {
  border: 1px solid #d2b496;
  border-radius: 999px;
  background: #ffffff;
  color: #5c3820;
  cursor: pointer;
  font: inherit;
  font-size: 0.8rem;
  font-weight: 800;
  padding: 2px 12px;
}
.customer-birthday__edit:hover {
  border-color: #5c3820;
  background: #f4e9dc;
}
.customer-birthday__form {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}
.customer-birthday__form input {
  min-height: 42px;
  border: 1px solid #d2b496;
  border-radius: 10px;
  background: #ffffff;
  color: #1f1b14;
  font: inherit;
  font-weight: 600;
  padding: 0 10px;
}
.customer-birthday__form input:focus {
  border-color: #5c3820;
  outline: none;
  box-shadow: 0 0 0 3px rgb(92 56 32 / 14%);
}
.customer-birthday__form small {
  color: #7a5640;
  font-size: 0.8rem;
  font-weight: 600;
}
.customer-birthday__error {
  flex-basis: 100%;
}
.customer-section-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}
.customer-coupon-list {
  display: grid;
  gap: 8px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.customer-coupon-list li {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  align-items: center;
  gap: 12px;
  border: 1px solid #d2b496;
  border-radius: 12px;
  background: #faf5ef;
  padding: 10px 14px;
}
.customer-coupon-list li > small {
  color: #7a5640;
  font-weight: 700;
}
.customer-coupon-name {
  min-width: 0;
  overflow-wrap: anywhere;
}
.customer-coupon-name strong {
  color: #1f1b14;
}
.customer-coupon-name small {
  color: #7a5640;
  font-size: 0.84rem;
  font-weight: 600;
}
/* 券的狀態：可使用（綠）/ 已使用（莓紅）/ 已過期（灰），和優惠券頁一致 */
.customer-coupon-status {
  display: inline-flex;
  min-height: 24px;
  align-items: center;
  border: 1px solid #d6d1dc;
  border-radius: 999px;
  background: #f1f0f3;
  color: #5b5563;
  font-size: 0.8rem;
  font-weight: 800;
  padding: 0 9px;
  white-space: nowrap;
}
.customer-coupon-status.is-usable {
  border-color: #bfd8cb;
  background: #f0faf4;
  color: #22614c;
}
.customer-coupon-status.is-used {
  border-color: #e3c3d1;
  background: #fbf1f5;
  color: #8a3459;
}
.customer-point-list {
  display: grid;
  gap: 8px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.customer-point-list li {
  display: grid;
  grid-template-columns: 3.2em minmax(0, 1fr) auto;
  align-items: center;
  gap: 12px;
  border: 1px solid #d2b496;
  border-radius: 12px;
  background: #faf5ef;
  padding: 10px 14px;
}
.customer-point-list li > small {
  color: #7a5640;
  font-weight: 700;
  white-space: nowrap;
}
/* 加點綠、扣點莓紅、記 0 灰 */
.customer-point-delta {
  color: #22614c;
  font-size: 1.05rem;
  font-weight: 900;
  text-align: center;
}
.customer-point-delta.is-minus {
  color: #8a3459;
}
.customer-point-delta.is-zero {
  color: #5b5563;
}
/* 邀請好友：邀請碼分大小寫，用等寬字避免 l／I、0／O 看錯 */
.customer-invite-code {
  font-family: ui-monospace, 'SFMono-Regular', Consolas, monospace;
  letter-spacing: 0.06em;
}
.customer-invite-count {
  grid-column: 1 / -1;
}
.customer-invite-count dd {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
@media (max-width: 760px) {
  .customer-stat-grid,
  .customer-contact-grid,
  .customer-order-row {
    grid-template-columns: 1fr;
  }
}
</style>
