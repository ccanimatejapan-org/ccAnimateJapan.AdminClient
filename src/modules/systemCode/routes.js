import { ROUTE_NAMES } from '@/shared/constants/routes'

export default [
  {
    // kind：animate-types（作品）/ activity-types（活動種類）/ product-types（商品種類）/ delivery-types（出貨方式）
    // / status-codes（狀態碼參考，唯讀），沒給或不認得時頁面導回作品
    path: '/system-codes/:kind?',
    name: ROUTE_NAMES.SYSTEM_CODES,
    component: () => import('@/modules/systemCode/pages/SystemCodesPage.vue'),
  },
  {
    // 舊網址（原本的「作品」頁）
    path: '/animate-types',
    redirect: { name: ROUTE_NAMES.SYSTEM_CODES, params: { kind: 'animate-types' } },
  },
]
