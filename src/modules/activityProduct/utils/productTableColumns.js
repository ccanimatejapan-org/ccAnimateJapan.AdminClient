import { toNumber } from '@/modules/activityProduct/utils/productMapper'
import { formatDateTime } from '@/shared/utils/format'

// 商品表格欄位（活動商品頁與庫存管理共用 ProductTable）。
// 表格預設只顯示名稱（含縮圖）/ 售價 / 庫存（/ 訂購數量）/ 庫存狀態 / 操作；
// hidden: true 的欄位內容在點名稱開啟的 ProductDetailDrawer 顯示，也可用「欄位」選單打開（getDisplay 是表格上的文字）。
// 商品名稱是開詳細資料的按鈕，locked 不能關。
export const createProductTableColumns = ({
  getProductTypeName,
  getCostTwd,
  stripHtml,
  includeActions = true,
  includeOrderedAmount = false,
}) => {
  const columns = [
    {
      key: 'name',
      label: '商品名稱',
      sortable: true,
      locked: true,
      getValue: (product) => product.name || '',
    },
    {
      key: 'price',
      label: '售價',
      sortable: true,
      getValue: (product) => toNumber(product.price),
    },
    {
      key: 'amount',
      label: '庫存數量',
      sortable: true,
      getValue: (product) => toNumber(product.amount),
    },
    {
      key: 'stockStatus',
      label: '庫存狀態',
      sortable: true,
      getValue: (product) => (product.isOutStock ? '缺貨' : '尚有庫存'),
    },
    {
      key: 'productType',
      label: '商品類型',
      sortable: true,
      hidden: true,
      getValue: (product) => getProductTypeName(product.productTypeId),
    },
    {
      key: 'costTwd',
      label: '台幣成本',
      sortable: true,
      hidden: true,
      getValue: (product) => getCostTwd(product),
      getDisplay: (product) => `NT$ ${toNumber(getCostTwd(product)).toLocaleString()}`,
    },
    {
      key: 'activityKind',
      label: '活動模式',
      sortable: true,
      hidden: true,
      getValue: (product) => (product.isPreOrder ? '預購' : '現貨'),
    },
    {
      key: 'info',
      label: '備註',
      sortable: true,
      hidden: true,
      getValue: (product) => stripHtml(product.info),
    },
    {
      key: 'updatedAt',
      label: '更新時間',
      sortable: true,
      hidden: true,
      getValue: (product) => product.updateAt || product.createdAt || '',
      getDisplay: (product) => formatDateTime(product.updateAt || product.createdAt),
    },
  ]

  if (includeOrderedAmount) {
    const amountIndex = columns.findIndex((column) => column.key === 'amount')
    columns.splice(amountIndex + 1, 0, {
      key: 'orderedAmount',
      label: '訂購數量',
      sortable: true,
      getValue: (product) => toNumber(product.orderedAmount),
    })
  }

  if (includeActions) {
    columns.push({
      key: 'actions',
      label: '操作',
      sortable: false,
    })
  }

  return columns
}
