// 訂單列表欄位。LINE 名稱預設不佔列表欄位（hidden），在訂單明細看；帳號後五碼預設顯示，
// 對帳時（「待對帳」篩選）不用一筆一筆點開明細。使用者可用列表上的「欄位」選單開關（useColumnPreferences）。
// 訂單編號是開明細的按鈕，locked 不能關。搜尋框仍可搜 LINE 名稱（orderSearch.js）。
export const createOrderColumns = () => [
  // 欄位顯示訂單編號；排序仍用內部 id（編號依建立順序遞增，且沒有編號的舊訂單也能排）。
  { key: 'id', label: '訂單編號', sortable: true, locked: true, getValue: (order) => Number(order.id || 0) },
  { key: 'subscriberName', label: '訂購人', sortable: true, getValue: (order) => order.subscriberName || '' },
  {
    key: 'memberDisplayName',
    label: 'LINE 名稱',
    sortable: true,
    hidden: true,
    getValue: (order) => order.memberDisplayName || '',
  },
  {
    key: 'subscriberBank',
    label: '帳號後五碼',
    sortable: true,
    getValue: (order) => order.subscriberBank || '',
  },
  { key: 'total', label: '金額', sortable: true, getValue: (order) => Number(order.grandTotal || 0) },
  { key: 'orderStatus', label: '訂單狀態', sortable: true, getValue: (order) => Number(order.orderStatus || 0) },
  { key: 'createdAt', label: '建立時間', sortable: true, getValue: (order) => new Date(order.createdAt || 0) },
  { key: 'actions', label: '操作', sortable: false },
]
