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
