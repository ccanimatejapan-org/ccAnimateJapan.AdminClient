<script setup>
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { storeToRefs } from 'pinia'
import AppSidebar from '@/layouts/AppSidebar.vue'
import GlobalSearchDialog from '@/modules/search/components/GlobalSearchDialog.vue'
import ActionIcon from '@/shared/components/ActionIcon.vue'
import { isGlobalSearchShortcut } from '@/modules/search/utils/globalSearch'
import { useNewOrdersStore } from '@/modules/order/stores/newOrdersStore'
import { useDashboardSummaryStore } from '@/modules/dashboard/stores/dashboardSummaryStore'
import { NAV_BADGES } from '@/shared/constants/navigation'
import { useSessionExpiryWatcher } from '@/shared/composables/useSessionExpiryWatcher'
import { useAuthStore } from '@/shared/stores/authStore'
import { readBooleanPreference, writeBooleanPreference } from '@/shared/utils/preferences'

const SIDEBAR_COLLAPSED_KEY = 'cc-admin.sidebar-collapsed'

const router = useRouter()
const route = useRoute()
const authStore = useAuthStore()
const adminName = computed(() => authStore.displayName)
// 頁首頭像圖塊：取名稱第一個字（中文名、英文帳號都適用）
const adminInitial = computed(() => (Array.from(String(adminName.value || '').trim())[0] || '?').toUpperCase())

// 選單徽章與首頁卡片的資料都由這裡輪詢：未處理訂單數（側欄訂單徽章、訂單頁活動徽章）
// 與首頁待辦彙總（庫存缺貨 / 許願池待處理徽章、首頁數字卡與各卡片清單）
const newOrdersStore = useNewOrdersStore()
const { count: newOrdersCount } = storeToRefs(newOrdersStore)
const dashboardSummaryStore = useDashboardSummaryStore()
const { summary: dashboardSummary } = storeToRefs(dashboardSummaryStore)
const badgeCounts = computed(() => ({
  [NAV_BADGES.NEW_ORDERS]: newOrdersCount.value,
  [NAV_BADGES.OUT_OF_STOCK]: dashboardSummary.value.outOfStockProductCount,
  [NAV_BADGES.PENDING_WISHES]: dashboardSummary.value.pendingWishCount,
}))

onMounted(() => {
  newOrdersStore.startPolling()
  dashboardSummaryStore.startPolling()
})
onUnmounted(() => {
  newOrdersStore.stopPolling()
  dashboardSummaryStore.stopPolling()
})

// 寬螢幕：側欄可收合成只剩圖示，記在 localStorage；窄螢幕（≤ 860px）：側欄改為抽屜，由漢堡鈕開關
const isSidebarCollapsed = ref(readBooleanPreference(SIDEBAR_COLLAPSED_KEY, false))
const isMobileNavOpen = ref(false)

const toggleSidebarCollapsed = () => {
  isSidebarCollapsed.value = !isSidebarCollapsed.value
  writeBooleanPreference(SIDEBAR_COLLAPSED_KEY, isSidebarCollapsed.value)
}

const closeMobileNav = () => {
  isMobileNavOpen.value = false
}

const onKeydown = (event) => {
  if (event.key === 'Escape') closeMobileNav()
}

watch(isMobileNavOpen, (open) => {
  if (open) document.addEventListener('keydown', onKeydown)
  else document.removeEventListener('keydown', onKeydown)
})

// 換頁（含瀏覽器上一頁）一律收起抽屜；也順便更新待辦數字（在庫存 / 訂單 / 許願池頁處理完回來就看得到）
watch(() => route.fullPath, closeMobileNav)
watch(() => route.fullPath, () => newOrdersStore.refresh())
watch(() => route.path, () => dashboardSummaryStore.refresh())

onUnmounted(() => document.removeEventListener('keydown', onKeydown))

// Ctrl K / ⌘K 全域搜尋（訂單 + 顧客）。在任何頁面、包括正在輸入時都能開；再按一次關閉。
const isSearchOpen = ref(false)
const openSearch = () => {
  closeMobileNav()
  isSearchOpen.value = true
}
const closeSearch = () => {
  isSearchOpen.value = false
}
const onSearchShortcut = (event) => {
  if (!isGlobalSearchShortcut(event)) return
  event.preventDefault()
  if (isSearchOpen.value) closeSearch()
  else openSearch()
}
const searchShortcutLabel = /Mac|iPhone|iPad/i.test(globalThis.navigator?.platform || '') ? '⌘K' : 'Ctrl K'

onMounted(() => document.addEventListener('keydown', onSearchShortcut))
onUnmounted(() => document.removeEventListener('keydown', onSearchShortcut))

// 登入後頁面一直開著、分頁切走很久再切回來時，token 可能已過期：切回時主動檢查並導回登入頁
useSessionExpiryWatcher()

const logout = () => {
  authStore.signOut()
  router.push('/pages/login')
}
</script>

<template>
  <div class="app-layout">
    <AppSidebar
      :collapsed="isSidebarCollapsed"
      :mobile-open="isMobileNavOpen"
      :current-path="route.path"
      :badge-counts="badgeCounts"
      @toggle-collapse="toggleSidebarCollapsed"
      @navigate="closeMobileNav"
    />
    <div v-if="isMobileNavOpen" class="sidebar-backdrop" aria-hidden="true" @click="closeMobileNav" />

    <div class="app-body">
      <header class="app-header">
        <div class="header-start">
          <button
            class="nav-toggle"
            type="button"
            aria-label="開啟選單"
            aria-controls="app-sidebar"
            :aria-expanded="isMobileNavOpen"
            @click="isMobileNavOpen = true"
          >
            <ActionIcon name="menu" />
          </button>
          <RouterLink class="header-brand" :to="{ name: 'Dashboard' }" aria-label="回首頁">
            <img src="/cc-admin-mark.svg" alt="" />
            <strong>CC 後臺</strong>
          </RouterLink>
        </div>

        <div class="header-actions">
          <button
            type="button"
            class="search-trigger"
            :aria-label="`搜尋訂單或顧客（${searchShortcutLabel}）`"
            aria-haspopup="dialog"
            @click="openSearch"
          >
            <ActionIcon name="search" />
            <span class="search-trigger__text">搜尋訂單、顧客</span>
            <kbd class="search-trigger__kbd">{{ searchShortcutLabel }}</kbd>
          </button>
          <span class="header-divider" aria-hidden="true" />
          <span class="admin-chip" :title="adminName">
            <span class="admin-chip__avatar" aria-hidden="true">{{ adminInitial }}</span>
            <span class="admin-chip__name">{{ adminName }}</span>
          </span>
          <button type="button" class="header-ghost-button" aria-label="登出" title="登出" @click="logout">
            <ActionIcon name="logout" />
          </button>
        </div>
      </header>

      <main class="app-main">
        <router-view />
      </main>
    </div>

    <GlobalSearchDialog v-if="isSearchOpen" @close="closeSearch" />
  </div>
</template>

<style scoped>
/* 頁首跟側欄同一套語彙：白底細線、10px 圓角、淡色圖塊、hover 淡灰底（#f1f4f2）。 */
.search-trigger {
  display: inline-flex;
  min-width: 240px;
  min-height: 38px;
  align-items: center;
  gap: 8px;
  border: 1px solid #d6dfd9;
  border-radius: 10px;
  background: #f7f9f8;
  color: #6b7871;
  cursor: pointer;
  font: inherit;
  font-size: 0.88rem;
  padding: 0 8px 0 12px;
  transition:
    border-color 140ms ease,
    background 140ms ease;
}

.search-trigger__text {
  flex: 1 1 auto;
  text-align: left;
}

.search-trigger:hover {
  border-color: #b9c7bf;
  background: #ffffff;
}

.search-trigger:focus-visible {
  outline: 2px solid #277867;
  outline-offset: 2px;
}

.search-trigger svg {
  width: 17px;
  height: 17px;
  flex: 0 0 auto;
  fill: none;
  stroke: currentColor;
  stroke-linecap: round;
  stroke-width: 2;
}

.search-trigger__kbd {
  border: 1px solid #d6dfd9;
  border-radius: 6px;
  background: #ffffff;
  color: #7a8781;
  font-family: inherit;
  font-size: 0.72rem;
  font-weight: 700;
  padding: 1px 6px;
}

.app-layout {
  display: flex;
  min-height: 100vh;
  align-items: flex-start;
  background: #eef2ef;
}

.app-body {
  min-width: 0;
  flex: 1 1 auto;
}

.app-header {
  display: flex;
  min-height: 60px;
  align-items: center;
  justify-content: space-between;
  gap: 18px;
  border-bottom: 1px solid #d6dfd9;
  background: #ffffff;
  padding: 0 24px;
}

.header-start {
  display: flex;
  min-width: 0;
  align-items: center;
  gap: 10px;
}

/* 漢堡鈕與頁首品牌只在窄螢幕（側欄變抽屜時）出現 */
.nav-toggle,
.header-brand {
  display: none;
}

.nav-toggle {
  width: 40px;
  height: 40px;
  flex: 0 0 auto;
  place-items: center;
  border: 1px solid #d6dfd9;
  border-radius: 10px;
  background: #ffffff;
  color: #13201c;
}

.nav-toggle:focus-visible {
  outline: 2px solid #277867;
  outline-offset: 2px;
}

.nav-toggle svg {
  width: 20px;
  height: 20px;
  fill: none;
  stroke: currentColor;
  stroke-linecap: round;
  stroke-width: 2;
}

.header-brand {
  min-width: 0;
  align-items: center;
  gap: 8px;
  color: #13201c;
  text-decoration: none;
}

.header-brand img {
  width: 30px;
  height: 30px;
  flex: 0 0 auto;
}

.header-brand strong {
  overflow: hidden;
  font-size: 0.95rem;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.header-actions {
  display: flex;
  min-width: 0;
  align-items: center;
  margin-left: auto;
  gap: 10px;
}

.header-divider {
  width: 1px;
  height: 24px;
  flex: 0 0 auto;
  background: #e4ebe7;
}

/* 目前登入者：頭像圖塊 + 名稱（同側欄的圖塊樣式） */
.admin-chip {
  display: inline-flex;
  min-width: 0;
  align-items: center;
  gap: 9px;
  color: #3d4b45;
  font-size: 0.9rem;
  font-weight: 600;
}

.admin-chip__avatar {
  display: grid;
  width: 30px;
  height: 30px;
  flex: 0 0 auto;
  place-items: center;
  border-radius: 8px;
  background: #e3ebe6;
  color: #277867;
  font-size: 0.85rem;
  font-weight: 800;
}

.admin-chip__name {
  max-width: 200px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* 跟側欄「收合選單」同款的無框圖示按鈕（登出） */
.header-ghost-button {
  display: inline-grid;
  width: 38px;
  height: 38px;
  flex: 0 0 auto;
  place-items: center;
  border: 0;
  border-radius: 10px;
  background: transparent;
  color: #6b7871;
  cursor: pointer;
  padding: 0;
  transition:
    background 140ms ease,
    color 140ms ease;
}

.header-ghost-button:hover {
  background: #f1f4f2;
  color: #13201c;
}

.header-ghost-button:focus-visible {
  outline: 2px solid #277867;
  outline-offset: 2px;
}

.app-main {
  padding: 28px;
}

.sidebar-backdrop {
  display: none;
}

@media (max-width: 860px) {
  .search-trigger {
    min-width: 0;
  }

  .search-trigger__kbd {
    display: none;
  }

  .app-layout {
    display: block;
  }

  .nav-toggle {
    display: grid;
  }

  .header-brand {
    display: flex;
  }

  .app-header {
    padding: 0 16px;
  }

  .sidebar-backdrop {
    position: fixed;
    inset: 0;
    z-index: 45;
    display: block;
    background: rgb(10 18 15 / 45%);
  }
}

@media (max-width: 560px) {
  .admin-chip__name,
  .header-divider,
  .search-trigger__text,
  .search-trigger__kbd {
    display: none;
  }

  .app-main {
    padding: 18px 16px;
  }
}
</style>
