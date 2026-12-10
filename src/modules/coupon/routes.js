import { ROUTE_NAMES } from '@/shared/constants/routes'

export default [
  {
    // tab：types（券種）/ issued（已發出的券）/ redemption（點數兌換）/ invites（邀請好友，可帶 ?inviter=會員id），
    // 沒給或不認得時頁面導回券種
    path: '/coupons/:tab?',
    name: ROUTE_NAMES.COUPONS,
    component: () => import('@/modules/coupon/pages/CouponManagementPage.vue'),
  },
]
