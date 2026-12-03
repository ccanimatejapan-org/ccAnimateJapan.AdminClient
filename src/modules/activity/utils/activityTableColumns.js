// Activity table column definitions. Type-name lookups and stripHtml are injected so the
// factory stays pure/testable while reusing the page's live activityTypes/animateTypes maps.
// hidden: true 的欄位預設不在表格顯示（內容在點名稱開啟的詳細資料抽屜），使用者可用「欄位」選單打開；
// 活動名稱是開詳細資料的按鈕，locked 不能關。
export const createActivityTableColumns = ({ getActivityTypeName, getAnimateTypeName, stripHtml }) => [
  {
    key: 'name',
    label: '活動名稱',
    sortable: true,
    locked: true,
    getValue: (activity) => activity.name || '',
  },
  {
    key: 'status',
    label: '活動狀態',
    sortable: true,
    getValue: (activity) => activity.statusText || '',
  },
  {
    key: 'preOrder',
    label: '活動模式',
    sortable: true,
    getValue: (activity) => activity.preOrderText || '',
  },
  {
    key: 'activityPeriod',
    label: '活動期間',
    sortable: true,
    getValue: (activity) => `${activity.activityStartDate || ''} ${activity.activityEndDate || ''}`,
  },
  {
    key: 'address',
    label: '活動地址',
    sortable: true,
    hidden: true,
    getValue: (activity) => activity.address || '',
  },
  {
    key: 'shippingMode',
    label: '運費模式',
    sortable: true,
    hidden: true,
    getValue: (activity) => activity.shippingModeText || '',
  },
  {
    key: 'groupBuyStatus',
    label: '開團狀態',
    sortable: true,
    hidden: true,
    getValue: (activity) => activity.groupBuyStatusText || '',
  },
  {
    key: 'activityType',
    label: '活動類型',
    sortable: true,
    hidden: true,
    getValue: (activity) => getActivityTypeName(activity.activityTypeId),
  },
  {
    key: 'animateType',
    label: '動漫',
    sortable: true,
    hidden: true,
    getValue: (activity) => getAnimateTypeName(activity.animateTypeId),
  },
  {
    key: 'officialShippingPeriod',
    label: '官方出貨期間',
    sortable: true,
    hidden: true,
    getValue: (activity) =>
      activity.isPreOrder
        ? `${activity.officialShippingStartDate || ''} ${activity.officialShippingEndDate || ''}`
        : '-',
    getDisplay: (activity) =>
      activity.isPreOrder
        ? [activity.officialShippingStartDate, activity.officialShippingEndDate].filter(Boolean).join(' ~ ')
        : '-',
  },
  {
    key: 'info',
    label: '備註',
    sortable: true,
    hidden: true,
    getValue: (activity) => stripHtml(activity.info),
  },
  {
    key: 'actions',
    label: '操作',
    sortable: false,
  },
]
