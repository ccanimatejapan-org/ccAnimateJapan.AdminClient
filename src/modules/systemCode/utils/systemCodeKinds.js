// 系統代碼管理頁的四種代碼。key 同時是網址 /system-codes/:kind 與後端 api/system-codes/{kind} 的路由字串，
// 後端白名單在 AdminAPI `Application/SystemCodes/SystemCodeKinds.cs`，兩邊要一致。
// usage：列表每列顯示的「使用中」數量（後端 SystemCodeResponse 的欄位）；只算未刪除的活動 / 商品 / 許願 / 會員地址，訂單全算。
// canCreate=false 的種類不顯示 ＋；keepOneEnabled 的種類最後一個啟用中的不能停用（後端也會擋）。

export const SYSTEM_CODE_KINDS = [
  {
    key: 'animate-types',
    label: '作品',
    hasImage: true,
    canCreate: true,
    description: '動漫作品與圓形頭像。前台「依作品逛」、許願池的作品選單、活動的「動漫」欄位都用這份。',
    placeholder: '例如：間諜家家酒',
    usage: [
      { field: 'activityCount', label: '活動' },
      { field: 'wishPoolCount', label: '許願' },
    ],
    disableEffects: [
      '新增 / 編輯活動時不能再選這個作品',
      '前台「依作品逛」與許願池的作品選單不再出現',
    ],
    renameNote: '改名會同步顯示在所有使用中的活動、許願與前台；圖片不變，重新上傳圖片時才以新名稱存檔。',
  },
  {
    key: 'activity-types',
    label: '活動種類',
    hasImage: false,
    canCreate: true,
    description: '活動的分類（例如一番賞、展覽），用在活動表單與活動列表的篩選。',
    placeholder: '例如：一番賞',
    usage: [{ field: 'activityCount', label: '活動' }],
    disableEffects: ['新增 / 編輯活動時不能再選這個種類'],
    renameNote: '改名會同步顯示在所有使用這個種類的活動。',
  },
  {
    key: 'product-types',
    label: '商品種類',
    hasImage: false,
    canCreate: true,
    description: '商品的分類，用在商品表單、商品 / 庫存篩選，以及 Excel 批次匯入（以名稱比對）。',
    placeholder: '例如：壓克力立牌',
    usage: [{ field: 'productCount', label: '商品' }],
    disableEffects: [
      '新增 / 編輯商品時不能再選這個種類',
      'Excel 匯入範本不再列出，匯入時填這個名稱會被當成錯誤',
    ],
    renameNote: 'Excel 批次匯入以名稱比對：改名後請重新下載匯入範本，舊範本裡的舊名稱會對不到。',
  },
  {
    key: 'delivery-types',
    label: '出貨方式',
    hasImage: false,
    // 不開放新增（新增後前台結帳馬上看得到，還要決定地址類型）；地址類型唯讀；至少保留一個啟用中。
    canCreate: false,
    keepOneEnabled: true,
    hasAddressKind: true,
    description: '顧客結帳時選的出貨方式，也用在會員地址簿與後台訂單表單。只能改名或停用，不開放新增。',
    placeholder: '例如：7-11 賣貨便',
    usage: [
      { field: 'orderCount', label: '訂單' },
      { field: 'addressCount', label: '會員地址' },
    ],
    disableEffects: [
      '前台結帳與會員地址簿不能再選這個出貨方式',
      '後台新增訂單時不能再選；既有訂單照常顯示，編輯時也可以保留原本的出貨方式',
      '會員已存的這類地址仍在，但結帳時要改用其他出貨方式',
    ],
    renameNote: '改名會同步顯示在前台結帳、會員地址簿與所有使用中的訂單（含訂單確認信、PDF）。',
  },
]

// 狀態碼參考分頁（唯讀，不是可編輯的代碼表），和上面的種類共用 /system-codes/:kind 網址。
export const STATUS_REFERENCE_TAB = Object.freeze({ key: 'status-codes', label: '狀態碼參考' })

export const isStatusReferenceTab = (key) => key === STATUS_REFERENCE_TAB.key

// 出貨方式的地址類型（deliveryTypes.addressKind）。權威在顧客端 WebAPI `Domain/Entities/AddressKind.cs`
// （AdminAPI 只原樣讀出），見 AdminAPI `docs/STATUS_CODES.md` 第 9 組。
export const ADDRESS_KIND_OPTIONS = Object.freeze([
  { value: 1, label: '賣貨便', note: '超商店取，需門市資訊' },
  { value: 2, label: '面交', note: '不需寄送地址' },
  { value: 3, label: '宅配地址', note: '需地址（DB 預設值）' },
])

export const getAddressKindLabel = (value) => {
  if (value == null || value === '') return ''
  const option = ADDRESS_KIND_OPTIONS.find((item) => item.value === Number(value))
  return option?.label || `#${value}`
}

export const DEFAULT_SYSTEM_CODE_KIND = SYSTEM_CODE_KINDS[0].key

export const getSystemCodeKind = (key) => SYSTEM_CODE_KINDS.find((kind) => kind.key === key) || null

// [{ label: '活動', count: 3 }, …]
export const getUsageCounts = (kind, item) =>
  (kind?.usage || []).map(({ field, label }) => ({ label, count: Number(item?.[field]) || 0 }))

export const getTotalUsage = (kind, item) =>
  getUsageCounts(kind, item).reduce((total, usage) => total + usage.count, 0)

// 列表每列的使用中說明，例如「活動 3・許願 1」；都沒有人用時「尚未使用」。
export const formatUsageSummary = (kind, item) => {
  const counts = getUsageCounts(kind, item)
  if (!counts.some((usage) => usage.count > 0)) return '尚未使用'
  return counts.map((usage) => `${usage.label} ${usage.count}`).join('・')
}
