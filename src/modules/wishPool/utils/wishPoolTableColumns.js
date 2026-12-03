// 許願池列表欄位。列表預設只留 許願商品（縮圖 + 作品 / 活動名稱）/ 支持數 / 開團狀態 / 建立時間 / 操作；
// 編號、活動名稱、商品連結等 hidden 欄位在點名稱開啟的 WishPoolDetailDrawer 看，也可用「欄位」選單打開。
// 許願商品是開詳細資料的按鈕、商品圖片顯示成文字沒意義，兩者 locked 不出現在「欄位」選單。
export const createWishPoolTableColumns = () => [
  {
    key: 'animateTypeName',
    label: '許願商品',
    sortable: true,
    locked: true,
    getValue: (item) => item.animateTypeName || '',
  },
  { key: 'reactionCount', label: '支持數', sortable: true, getValue: (item) => Number(item.reactionCount || 0) },
  { key: 'groupBuyDecision', label: '開團狀態', sortable: true, getValue: (item) => item.groupBuyDecision || '' },
  { key: 'createdAt', label: '建立時間', sortable: true, getValue: (item) => new Date(item.createdAt || 0) },
  {
    key: 'id',
    label: '編號',
    sortable: true,
    hidden: true,
    getValue: (item) => Number(item.id || 0),
    getDisplay: (item) => (item.id ? `#${item.id}` : ''),
  },
  {
    key: 'activityName',
    label: '活動名稱',
    sortable: true,
    hidden: true,
    getValue: (item) => item.activityName || '',
  },
  {
    key: 'productImageUrl',
    label: '商品圖片',
    sortable: true,
    hidden: true,
    locked: true,
    getValue: (item) => item.productImageUrl || '',
  },
  { key: 'productUrl', label: '商品連結', sortable: true, hidden: true, getValue: (item) => item.productUrl || '' },
  { key: 'actions', label: '操作', sortable: false },
]
