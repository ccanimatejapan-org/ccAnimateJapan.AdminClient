// 全站導覽設定：左側選單（DefaultLayout / AppSidebar）與登入頁品牌面板共用同一份資料，
// 新增或調整功能入口只改這裡。path 必須與各模組 routes.js 的 path 一致。
// accent 是各模組代表色（與頁面配色一致）；badge 為徽章來源鍵，由 layout 對應實際數字。

export const NAV_ICON_PATHS = {
  home: ['M3 11 12 4l9 7', 'M5 10v10h14V10', 'M10 20v-6h4v6'],
  calendar: [
    'M8 3v4',
    'M16 3v4',
    'M4 9h16',
    'M6 5h12a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Z',
  ],
  inventory: ['M12 3 21 8l-9 5-9-5 9-5Z', 'M3 8v8l9 5 9-5V8', 'M12 13v8'],
  receipt: [
    'M7 3h10a2 2 0 0 1 2 2v16l-3-2-2 2-2-2-2 2-2-2-3 2V5a2 2 0 0 1 2-2Z',
    'M8 8h8',
    'M8 12h8',
    'M8 16h5',
  ],
  chart: ['M5 19V9', 'M12 19V5', 'M19 19v-8', 'M3 19h18'],
  users: [
    'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2',
    'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z',
    'M22 21v-2a4 4 0 0 0-3-3.87',
    'M16 3.13a4 4 0 0 1 0 7.75',
  ],
  star: ['M12 3l2.2 6.4H21l-5.4 3.9 2.1 6.4L12 16.2 6.3 19.7l2.1-6.4L3 9.4h6.8L12 3Z'],
  // 和 actionIcons 的 ticket（發券按鈕）同一個票券圖形
  ticket: [
    'M4 6h16a1 1 0 0 1 1 1v3a2 2 0 0 0 0 4v3a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-3a2 2 0 0 0 0-4V7a1 1 0 0 1 1-1Z',
    'M15 6v2',
    'M15 11v2',
    'M15 16v2',
  ],
  art: [
    'M4 5h16a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1Z',
    'M3 16l5-4 4 3 3-2 6 5',
    'M9 10a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0Z',
  ],
}

export const NAV_BADGES = {
  NEW_ORDERS: 'newOrders',
  OUT_OF_STOCK: 'outOfStock',
  PENDING_WISHES: 'pendingWishes',
}

// 徽章數字的讀法（螢幕報讀用）：「訂單，有 3 筆未處理」
export const NAV_BADGE_UNITS = {
  [NAV_BADGES.NEW_ORDERS]: '筆未處理',
  [NAV_BADGES.OUT_OF_STOCK]: '項缺貨',
  [NAV_BADGES.PENDING_WISHES]: '筆待處理',
}

export const getNavBadgeAriaLabel = (label, badge, count) =>
  count > 0 ? `${label}，有 ${count} ${NAV_BADGE_UNITS[badge] || '筆未處理'}` : label

export const NAV_GROUPS = [
  {
    key: 'home',
    label: '',
    // 首頁就是「今日待辦」（只放要動手的事，功能入口都在選單）
    items: [{ key: 'dashboard', label: '今日待辦', title: '今日待辦', path: '/dashboard', icon: 'home', accent: '#7f9a90' }],
  },
  {
    key: 'catalog',
    label: '商品',
    items: [
      { key: 'activities', label: '活動與商品', title: '活動管理', path: '/activities', icon: 'calendar', accent: '#b84d55' },
      { key: 'inventory', label: '庫存', title: '庫存管理', path: '/inventory', icon: 'inventory', accent: '#277867', badge: NAV_BADGES.OUT_OF_STOCK },
    ],
  },
  {
    key: 'sales',
    label: '銷售',
    items: [
      {
        key: 'orders',
        label: '訂單',
        title: '訂單管理',
        path: '/orders',
        icon: 'receipt',
        accent: '#c48445',
        badge: NAV_BADGES.NEW_ORDERS,
      },
      { key: 'customers', label: '顧客', title: '顧客管理', path: '/customers', icon: 'users', accent: '#5c3820' },
      {
        key: 'wishPools',
        label: '許願池',
        title: '許願池管理',
        path: '/wish-pools',
        icon: 'star',
        accent: '#2f6f8f',
        badge: NAV_BADGES.PENDING_WISHES,
      },
    ],
  },
  {
    key: 'marketing',
    label: '行銷',
    items: [
      { key: 'coupons', label: '優惠券與點數', title: '優惠券與點數', path: '/coupons', icon: 'ticket', accent: '#a8456f' },
    ],
  },
  {
    key: 'settings',
    label: '分析與設定',
    items: [
      { key: 'reports', label: '報表分析', title: '報表分析', path: '/reports', icon: 'chart', accent: '#5468a6' },
      { key: 'systemCodes', label: '系統代碼', title: '系統代碼管理', path: '/system-codes', icon: 'art', accent: '#7a5bb0' },
    ],
  },
]

export const NAV_ITEMS = NAV_GROUPS.flatMap((group) => group.items)

// 首頁（今日待辦）以外的所有功能入口（登入頁品牌面板的模組圖塊用它）。
export const MODULE_NAV_ITEMS = NAV_ITEMS.filter((item) => item.key !== 'dashboard')

// 目前路徑是否屬於該選單項目（含子頁，例如 /activities/42/products 屬於「活動與商品」）。
export const isNavItemActive = (item, currentPath = '') =>
  currentPath === item.path || currentPath.startsWith(`${item.path}/`)
