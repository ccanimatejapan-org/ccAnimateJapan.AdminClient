import { MAX_STOCK_QUANTITY, MAX_UNIT_AMOUNT } from '@/shared/constants/productLimits'

const formatLimit = (value) => value.toLocaleString('en-US')

// Returns a message when the quantity or the unit cost/price is above its limit, or '' when both are within range.
export const getStockLimitError = ({ amount, unitValue, inOrOut }) => {
  if (Number(amount) > MAX_STOCK_QUANTITY) return `數量不可超過 ${formatLimit(MAX_STOCK_QUANTITY)}。`
  if (Number(unitValue) > MAX_UNIT_AMOUNT) {
    return `${inOrOut ? '單位成本' : '單位售價'}不可超過 ${formatLimit(MAX_UNIT_AMOUNT)}。`
  }

  return ''
}

// 「進貨 5 件」/「出貨 2 件」：刪除確認與成功訊息共用
export const describeStockTransaction = (transaction) =>
  `${transaction?.inOrOut ? '進貨' : '出貨'} ${Number(transaction?.amount || 0).toLocaleString()} 件`

// 刪除確認列的提醒：庫存怎麼變。出貨紀錄沒有存是哪張訂單，所以訂單的出貨狀態不會改回（與後端一致）。
export const getStockTransactionDeleteNote = (transaction) => {
  const amount = Number(transaction?.amount || 0).toLocaleString()
  return transaction?.inOrOut
    ? `庫存會減少 ${amount} 件。`
    : `庫存會加回 ${amount} 件，訂單仍維持已出貨。`
}

// ── 明細列行內編輯 ─────────────────────────────────────────────
// 進貨：可改數量與單位成本；出貨：只能改單位售價（數量與訂單綁定）。規則鏡像後端 UpdateProductStockTransactionHandler。

export const STOCK_OUT_EDIT_NOTE = '出貨數量與訂單綁定，只能修改單位售價。'

const getUnitValue = (transaction) => (transaction?.inOrOut ? transaction?.unitCost : transaction?.unitPrice)

const toInputValue = (value) => (value == null ? '' : Number(value))

// 表單：amount（出貨時只是顯示用）、unitValue（進貨＝單位成本、出貨＝單位售價）。
export const createStockTransactionEditForm = (transaction) => ({
  amount: toInputValue(transaction?.amount),
  unitValue: toInputValue(getUnitValue(transaction)),
})

const isBlank = (value) => value === '' || value == null

// 回傳錯誤訊息，全部通過回 ''。表單 novalidate 時 input 的 min/max 不會擋，所以一定要走這裡。
export const getStockTransactionEditError = (transaction, form) => {
  const inOrOut = Boolean(transaction?.inOrOut)
  const amount = inOrOut ? Number(form?.amount) : Number(transaction?.amount)
  const unitValue = Number(form?.unitValue)

  if (inOrOut && (isBlank(form?.amount) || !Number.isInteger(amount) || amount <= 0)) {
    return '數量必須是大於 0 的整數。'
  }

  if (isBlank(form?.unitValue) || !Number.isInteger(unitValue) || unitValue < 0) {
    return inOrOut ? '單位成本必須是大於或等於 0 的整數。' : '單位售價必須是大於或等於 0 的整數。'
  }

  return getStockLimitError({ amount, unitValue, inOrOut })
}

export const buildStockTransactionUpdatePayload = (transaction, form) =>
  transaction?.inOrOut
    ? { amount: Number(form.amount), unitCost: Number(form.unitValue) }
    : { unitPrice: Number(form.unitValue) }

// 沒改任何值 → 直接結束編輯，不打 API。
export const isStockTransactionEditUnchanged = (transaction, form) => {
  const sameUnitValue = !isBlank(form?.unitValue) && Number(form.unitValue) === Number(getUnitValue(transaction))
  if (!transaction?.inOrOut) return sameUnitValue
  return sameUnitValue && !isBlank(form?.amount) && Number(form.amount) === Number(transaction.amount)
}
