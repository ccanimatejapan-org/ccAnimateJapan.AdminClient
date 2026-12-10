import {
  ActivityEnum,
  activityStatusOptions,
  GroupBuyStatus,
  ShippingMode,
  shippingModeOptions,
  shippingShareRuleOptions,
  toGroupBuyStatusText,
} from '@/modules/activity/utils/activityMapper'
import {
  ORDER_PRODUCT_STATUS_OPTIONS,
  ORDER_STATUS_OPTIONS,
  PAYMENT_STATUS_OPTIONS,
  SHIPPING_PAYMENT_STATUS_OPTIONS,
} from '@/modules/order/utils/orderStatuses'
import { WISH_POOL_DECISIONS, WISH_POOL_DECISION_LABELS } from '@/modules/wishPool/utils/wishPoolDecisions'
import { ADDRESS_KIND_OPTIONS } from '@/modules/systemCode/utils/systemCodeKinds'
import { COUPON_NOTIFICATION_STATUS, COUPON_NOTIFICATION_STATUS_OPTIONS, DISCOUNT_TYPE, DISCOUNT_TYPE_OPTIONS } from '@/shared/constants/couponTypes'
import { POINT_LEDGER_REASON, POINT_LEDGER_REASON_OPTIONS } from '@/shared/constants/pointLedger'

// 「狀態碼參考」分頁（唯讀）：存在 DB、但意義寫在程式裡的 14 組狀態碼。這些值本身就是業務規則
// （例如訂單狀態 ≥ 4 鎖商品），所以只給查、不開放編輯。
// 標籤直接取各頁面正在用的常數（activityMapper / orderStatuses / wishPoolDecisions / couponTypes / pointLedger），和畫面上看到的一致；
// 只有後台其他頁面沒用到的（地址類型、補運費的 0、永久清理狀態）在這裡補。
// 權威與四個 repo 的鏡像位置見 AdminAPI `docs/STATUS_CODES.md`，順序與編號也照那份。
// defaultValue 為 null 表示 DB 沒有預設值（建立時一定要指定）。

const fromOptions = (options, notes = {}) =>
  options.map(({ value, label }) => ({ value, label, note: notes[value] || '' }))

export const STATUS_CODE_GROUPS = Object.freeze([
  {
    key: 'activity-status',
    title: '活動狀態',
    field: 'activities.status',
    defaultValue: ActivityEnum.NotStarted,
    description: '依活動開始 / 結束日期自動計算，不用手動改。只有「進行中」可以下單。',
    rows: fromOptions(activityStatusOptions, {
      [ActivityEnum.Started]: '唯一可以下單的狀態',
    }),
  },
  {
    key: 'group-buy-status',
    title: '開團狀態',
    field: 'activities.groupBuyStatus',
    defaultValue: GroupBuyStatus.NotRequired,
    description: '現貨活動固定「不需開團」；預購活動從「募集中」開始，由管理員或排程改成已成團 / 流團。',
    rows: Object.values(GroupBuyStatus).map((value) => ({
      value,
      label: toGroupBuyStatusText(value),
      note: value === GroupBuyStatus.Failed ? '可開放顧客補運費' : '',
    })),
  },
  {
    key: 'shipping-mode',
    title: '運費模式',
    field: 'activities.shippingMode',
    defaultValue: ShippingMode.NoShipping,
    description: '建立活動時選擇。',
    rows: fromOptions(shippingModeOptions, {
      [ShippingMode.PerItemPrepaid]: '每件預收運費，加在售價上',
      [ShippingMode.FreeOverAmount]: '未達門檻時運費由顧客分攤',
    }),
  },
  {
    key: 'shipping-share-rule',
    title: '分攤規則',
    field: 'activities.shippingShareRule',
    defaultValue: 'ByQuantity',
    description: '由運費模式決定，不能自己選：滿額免運 → 依金額比例，其他 → 依數量。',
    rows: fromOptions(shippingShareRuleOptions),
  },
  {
    key: 'order-status',
    title: '訂單狀態',
    field: 'orders.orderStatus',
    defaultValue: 1,
    description: '狀態 4（預購已完成）以後商品、數量與備註不能再改；損益報表只算 3～7。',
    rows: fromOptions(ORDER_STATUS_OPTIONS, {
      4: '從這裡開始商品鎖定',
      8: '不算進報表',
    }),
  },
  {
    key: 'payment-status',
    title: '付款狀態',
    field: 'orders.paymentStatus',
    defaultValue: 1,
    description: '建單預設 1（尚未付款）。損益報表只算 3（款項已收到）；2（顧客已回報）還沒對帳，算未收款。',
    rows: fromOptions(PAYMENT_STATUS_OPTIONS, {
      2: '顧客回報已匯款，等待對帳',
    }),
  },
  {
    key: 'order-product-status',
    title: '訂單商品狀態',
    field: 'orderProducts.orderProductStatus',
    defaultValue: 1,
    description: '每一個訂單商品各自一個狀態。',
    rows: fromOptions(ORDER_PRODUCT_STATUS_OPTIONS),
  },
  {
    key: 'shipping-payment-status',
    title: '補運費付款狀態',
    field: 'orders.shippingPaymentStatus',
    defaultValue: 0,
    description: '流團補運費用，沒有金流，都是人工標記。只有「已付款」才認列補運費收入。訂單改成「顧客已付款」時，1 會自動改成 2。',
    rows: [{ value: 0, label: '無', note: '沒有補運費' }, ...fromOptions(SHIPPING_PAYMENT_STATUS_OPTIONS)],
  },
  {
    key: 'address-kind',
    title: '地址類型',
    field: 'deliveryTypes.addressKind',
    defaultValue: 3,
    description: '每個出貨方式固定一種，決定前台結帳要填門市還是地址。權威在顧客端 WebAPI。',
    rows: ADDRESS_KIND_OPTIONS.map(({ value, label, note }) => ({ value, label, note })),
  },
  {
    key: 'activity-purge-status',
    title: '活動永久清理狀態',
    field: 'activityPurgeStates.purgeStatus',
    defaultValue: 'Pending',
    description: '刪除的活動放在回收桶 30 天後由排程永久清理；清理中或失敗後就不能還原。',
    rows: [
      { value: 'Pending', label: '等待清理', note: '30 天內可還原' },
      { value: 'Processing', label: '清理中', note: '不能還原' },
      { value: 'Protected', label: '訂單保護', note: '有訂單，不會清理，可還原' },
      { value: 'Failed', label: '清理失敗', note: '不再自動重試，不能還原' },
    ],
  },
  {
    key: 'wish-pool-decision',
    title: '許願池開團回覆',
    field: 'wishPools.groupBuyDecision',
    defaultValue: WISH_POOL_DECISIONS.PENDING,
    description: '只是管理員對許願的回覆，不會自動建立活動或訂單。',
    rows: Object.values(WISH_POOL_DECISIONS).map((value) => ({
      value,
      label: WISH_POOL_DECISION_LABELS[value],
      note: '',
    })),
  },
  {
    key: 'coupon-discount-type',
    title: '優惠方式',
    field: 'couponTypes.discountType',
    defaultValue: null,
    description: '建立券種時選擇，發出後不能改。百分比的值要小於 100，可另設最多折多少。',
    rows: fromOptions(DISCOUNT_TYPE_OPTIONS, {
      [DISCOUNT_TYPE.FIXED_AMOUNT]: '折抵金額不超過商品小計',
      [DISCOUNT_TYPE.PERCENT]: '折扣無條件進位到元',
    }),
  },
  {
    key: 'point-ledger-reason',
    title: '點數原因',
    field: 'memberPointLedger.reason',
    defaultValue: null,
    description: '每一筆點數增減都記一列，餘額＝全部加總。',
    rows: fromOptions(POINT_LEDGER_REASON_OPTIONS, {
      [POINT_LEDGER_REASON.ACTIVITY_ISSUED]: '固定 +1',
      [POINT_LEDGER_REASON.REVOKED]: '−1；點數已兌換掉時記 0',
      [POINT_LEDGER_REASON.ADMIN_ADJUSTED]: '−99～99，不能是 0',
      [POINT_LEDGER_REASON.REDEEMED]: '顧客在前台兌換優惠券',
    }),
  },
  {
    key: 'coupon-notification-status',
    title: '發券 LINE 通知狀態',
    field: 'memberCouponNotifications.status',
    defaultValue: COUPON_NOTIFICATION_STATUS.PENDING,
    description: '只有手動發券且勾選「傳 LINE 通知」才會有這筆；LINE 失敗不影響券。',
    rows: fromOptions(COUPON_NOTIFICATION_STATUS_OPTIONS, {
      [COUPON_NOTIFICATION_STATUS.FAILED]: '重試 3 次仍失敗',
      [COUPON_NOTIFICATION_STATUS.SKIPPED]: '會員已停用或沒有 LINE 帳號',
    }),
  },
])

// 搜尋：比對群組名稱、欄位、值、標籤、說明（不分大小寫）；群組名稱或欄位相符時整組列出。
export const filterStatusCodeGroups = (groups = STATUS_CODE_GROUPS, keyword = '') => {
  const folded = String(keyword ?? '').trim().toLowerCase()
  if (!folded) return groups

  const matches = (...values) => values.some((value) => String(value ?? '').toLowerCase().includes(folded))

  return groups
    .map((group) => {
      if (matches(group.title, group.field)) return group
      const rows = group.rows.filter((row) => matches(row.value, row.label, row.note))
      return rows.length ? { ...group, rows } : null
    })
    .filter(Boolean)
}
