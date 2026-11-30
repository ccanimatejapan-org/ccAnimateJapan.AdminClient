import { sanitizeHtml } from '@/shared/utils/html'
import { MAX_JAPAN_COST, MAX_PRICE, MAX_RATE, MAX_STOCK_QUANTITY } from '@/shared/constants/productLimits'
import { toNumber } from '@/modules/activityProduct/utils/productMapper'

export const createEmptyProductForm = () => ({
  name: '',
  japanCost: 0,
  rate: 0.202,
  saleRate: 0.225,
  price: 0,
  amount: '',
  isOutStock: false,
  productTypeId: 1,
  info: '',
})

export const getSaleRateFromProduct = (product) => {
  const japanCost = toNumber(product.japanCost)
  const price = toNumber(product.price)

  if (japanCost <= 0) return toNumber(product.rate, createEmptyProductForm().saleRate)

  return Number((price / japanCost).toFixed(4))
}

const SPOT_AMOUNT_ERROR = '現貨商品數量必須是大於 0 的整數。'

// 現貨新增商品的初始庫存必須是 >= 1 的整數；空白、0、負數、小數或非數字都回錯誤訊息，合法則回 ''。
// 注意 Number('') 與 Number(null) 都是 0，所以空白也會落在 < 1 而回錯誤。
export const getSpotAmountError = (amount) => {
  const numberValue = Number(amount)
  return Number.isInteger(numberValue) && numberValue >= 1 ? '' : SPOT_AMOUNT_ERROR
}

const formatLimit = (value) => value.toLocaleString('en-US')

const STOCK_QUANTITY_LIMIT_ERROR = `商品數量不可超過 ${formatLimit(MAX_STOCK_QUANTITY)}。`

// Returns a message for the first number above its limit, or '' when every number is within range.
// The initial stock is only checked when it is actually sent (creating a product in a spot activity).
export const getProductLimitError = (form, { checkAmount = false } = {}) => {
  if (Number(form.japanCost) > MAX_JAPAN_COST) return `成本(日)不可超過 ${formatLimit(MAX_JAPAN_COST)}。`
  if (Number(form.rate) > MAX_RATE) return `成本匯率不可超過 ${MAX_RATE}。`
  if (Number(form.price) > MAX_PRICE) return `售價不可超過 ${formatLimit(MAX_PRICE)}。`
  if (checkAmount && Number(form.amount) > MAX_STOCK_QUANTITY) return STOCK_QUANTITY_LIMIT_ERROR

  return ''
}

// 現貨複製商品時輸入的副本初始庫存：必須是 >= 1 的整數，且不超過單筆庫存上限；合法回 ''。
export const getSpotCopyAmountError = (amount) => {
  const amountError = getSpotAmountError(amount)
  if (amountError) return amountError
  if (Number(amount) > MAX_STOCK_QUANTITY) return STOCK_QUANTITY_LIMIT_ERROR

  return ''
}

// Pure payload-shape helper: trims/coerces the form fields and conditionally adds the
// pre-order stock flag and the create-only amount, mirroring the original page exactly.
export const buildProductPayload = (form, { isPreOrderActivity, isSpotActivity, isEditing } = {}) => {
  const payload = {
    name: form.name.trim(),
    japanCost: toNumber(form.japanCost),
    rate: toNumber(form.rate),
    price: toNumber(form.price),
    productTypeId: toNumber(form.productTypeId),
    info: sanitizeHtml(form.info).trim(),
  }

  if (isPreOrderActivity) {
    payload.isOutStock = form.isOutStock === true
  }

  if (!isEditing) {
    payload.amount = isSpotActivity ? Math.max(0, toNumber(form.amount)) : 0
  }

  return payload
}
