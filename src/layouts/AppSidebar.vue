<script setup>
import { NAV_GROUPS, NAV_ICON_PATHS, getNavBadgeAriaLabel, isNavItemActive } from '@/shared/constants/navigation'

const props = defineProps({
  collapsed: {
    type: Boolean,
    default: false,
  },
  mobileOpen: {
    type: Boolean,
    default: false,
  },
  currentPath: {
    type: String,
    default: '',
  },
  // { [NAV_BADGES.X]: number }，沒有或 0 就不顯示徽章
  badgeCounts: {
    type: Object,
    default: () => ({}),
  },
})

defineEmits(['toggle-collapse', 'navigate'])

const getBadgeCount = (item) => (item.badge ? Number(props.badgeCounts[item.badge]) || 0 : 0)

const getItemAriaLabel = (item) => getNavBadgeAriaLabel(item.label, item.badge, getBadgeCount(item))
</script>

<template>
  <aside
    id="app-sidebar"
    class="app-sidebar"
    :class="{ 'is-collapsed': collapsed, 'is-mobile-open': mobileOpen }"
    aria-label="主選單"
  >
    <RouterLink class="sidebar-brand" :to="{ name: 'Dashboard' }" title="CC 日本動漫代購 後臺管理系統" @click="$emit('navigate')">
      <img class="sidebar-brand-mark" src="/cc-admin-mark.svg" alt="" />
      <span class="sidebar-brand-text">CC 後臺</span>
    </RouterLink>

    <nav class="sidebar-nav">
      <div v-for="group in NAV_GROUPS" :key="group.key" class="sidebar-group">
        <p v-if="group.label" class="sidebar-group-label">{{ group.label }}</p>
        <RouterLink
          v-for="item in group.items"
          :key="item.key"
          class="sidebar-link"
          :class="{ 'is-active': isNavItemActive(item, currentPath) }"
          :to="item.path"
          :style="{ '--nav-accent': item.accent }"
          :title="collapsed ? item.label : undefined"
          :aria-label="getItemAriaLabel(item)"
          :aria-current="isNavItemActive(item, currentPath) ? 'page' : undefined"
          @click="$emit('navigate')"
        >
          <span class="sidebar-icon-tile" aria-hidden="true">
            <svg class="sidebar-icon" viewBox="0 0 24 24">
              <path v-for="path in NAV_ICON_PATHS[item.icon]" :key="path" :d="path" />
            </svg>
          </span>
          <span class="sidebar-label">{{ item.label }}</span>
          <span v-if="getBadgeCount(item) > 0" class="sidebar-badge" aria-hidden="true">
            {{ getBadgeCount(item) > 99 ? '99+' : getBadgeCount(item) }}
          </span>
        </RouterLink>
      </div>
    </nav>

    <button
      class="sidebar-collapse"
      type="button"
      :aria-label="collapsed ? '展開選單' : '收合選單'"
      :aria-expanded="!collapsed"
      aria-controls="app-sidebar"
      @click="$emit('toggle-collapse')"
    >
      <svg class="sidebar-icon" viewBox="0 0 24 24" aria-hidden="true">
        <path v-if="collapsed" d="m9 6 6 6-6 6" />
        <path v-else d="m15 6-6 6 6 6" />
      </svg>
      <span class="sidebar-label">收合選單</span>
    </button>
  </aside>
</template>

<style scoped>
/* 淺色側欄：白底 + 細分隔線，跟頂列連成一個 L 形外框；
   每個入口的圖示放在該模組代表色的小圖塊裡（跟登入頁品牌圖塊同一套語彙）。 */
.app-sidebar {
  position: sticky;
  top: 0;
  z-index: 20;
  display: flex;
  width: 224px;
  height: 100vh;
  flex-direction: column;
  gap: 6px;
  overflow-x: hidden;
  overflow-y: auto;
  border-right: 1px solid #d6dfd9;
  background: #ffffff;
  color: #3d4b45;
  padding: 14px 10px;
  transition: width 160ms ease;
}

.app-sidebar.is-collapsed {
  width: 68px;
}

.sidebar-brand {
  display: flex;
  min-height: 44px;
  align-items: center;
  gap: 10px;
  border-radius: 10px;
  color: #13201c;
  font-weight: 800;
  padding: 4px 8px 12px;
  text-decoration: none;
}

.sidebar-brand-mark {
  width: 32px;
  height: 32px;
  flex: 0 0 auto;
}

.sidebar-brand-text,
.sidebar-label,
.sidebar-group-label {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.sidebar-nav {
  display: grid;
  flex: 1 1 auto;
  align-content: start;
  gap: 10px;
}

.sidebar-group {
  display: grid;
  gap: 2px;
}

.sidebar-group-label {
  margin: 0;
  color: #8a978f;
  font-size: 0.72rem;
  font-weight: 700;
  letter-spacing: 0.1em;
  padding: 6px 12px 2px;
}

.sidebar-link,
.sidebar-collapse {
  position: relative;
  display: flex;
  min-height: 42px;
  align-items: center;
  gap: 11px;
  border: 0;
  border-radius: 10px;
  background: transparent;
  color: inherit;
  font-size: 0.92rem;
  font-weight: 500;
  padding: 0 8px;
  text-align: left;
  text-decoration: none;
  transition:
    background 140ms ease,
    color 140ms ease;
}

.sidebar-link:hover,
.sidebar-collapse:hover {
  background: #f1f4f2;
  color: #13201c;
}

.sidebar-link:focus-visible,
.sidebar-collapse:focus-visible,
.sidebar-brand:focus-visible {
  outline: 2px solid #277867;
  outline-offset: -2px;
}

/* 目前頁面：整列淡淡染上模組色，圖塊變實色 */
.sidebar-link.is-active {
  background: color-mix(in srgb, var(--nav-accent) 10%, #ffffff);
  color: #13201c;
  font-weight: 700;
}

.sidebar-icon-tile {
  display: grid;
  width: 30px;
  height: 30px;
  flex: 0 0 auto;
  place-items: center;
  border-radius: 8px;
  background: color-mix(in srgb, var(--nav-accent) 12%, #ffffff);
  color: var(--nav-accent);
  transition:
    background 140ms ease,
    color 140ms ease;
}

.sidebar-link.is-active .sidebar-icon-tile {
  background: var(--nav-accent);
  color: #ffffff;
}

.sidebar-icon {
  width: 20px;
  height: 20px;
  flex: 0 0 auto;
  fill: none;
  stroke: currentColor;
  stroke-linecap: round;
  stroke-linejoin: round;
  stroke-width: 1.9;
}

.sidebar-icon-tile .sidebar-icon {
  width: 17px;
  height: 17px;
}

.sidebar-badge {
  min-width: 22px;
  margin-left: auto;
  border-radius: 999px;
  background: #d64550;
  color: #ffffff;
  font-size: 0.74rem;
  font-weight: 800;
  line-height: 20px;
  padding: 0 7px;
  text-align: center;
}

.sidebar-collapse {
  width: 100%;
  flex: 0 0 auto;
  color: #6b7871;
}

/* 收合鈕的圖示對齊上方 30px 圖塊的中心 */
.sidebar-collapse .sidebar-icon {
  margin-inline: 5px;
}

/* 收合：只剩圖示，徽章縮成圖示右上角的小圓點數字 */
.is-collapsed .sidebar-brand-text,
.is-collapsed .sidebar-label,
.is-collapsed .sidebar-group-label {
  display: none;
}

.is-collapsed .sidebar-group + .sidebar-group {
  border-top: 1px solid #e4ebe7;
  padding-top: 8px;
}

.is-collapsed .sidebar-link,
.is-collapsed .sidebar-collapse {
  justify-content: center;
  padding: 0;
}

.is-collapsed .sidebar-brand {
  justify-content: center;
  padding-inline: 0;
}

.is-collapsed .sidebar-badge {
  position: absolute;
  top: 2px;
  right: 4px;
  min-width: 18px;
  font-size: 0.66rem;
  line-height: 16px;
  padding: 0 4px;
}

/* 窄螢幕：側欄改成從左側滑出的抽屜，收合設定不套用 */
@media (max-width: 860px) {
  .app-sidebar,
  .app-sidebar.is-collapsed {
    position: fixed;
    inset: 0 auto 0 0;
    z-index: 50;
    width: min(260px, 82vw);
    box-shadow: 12px 0 36px rgb(19 32 28 / 16%);
    transform: translateX(-100%);
    /* visibility 跟著轉場：關閉時等滑出結束才隱藏，隱藏後連結不會被 Tab 到 */
    transition:
      transform 180ms ease,
      visibility 180ms;
    visibility: hidden;
  }

  .app-sidebar.is-mobile-open {
    transform: translateX(0);
    visibility: visible;
  }

  .is-collapsed .sidebar-brand-text,
  .is-collapsed .sidebar-label,
  .is-collapsed .sidebar-group-label {
    display: block;
  }

  .is-collapsed .sidebar-link {
    justify-content: flex-start;
    padding: 0 8px;
  }

  .is-collapsed .sidebar-brand {
    justify-content: flex-start;
    padding: 4px 8px 12px;
  }

  .is-collapsed .sidebar-badge {
    position: static;
  }

  .sidebar-collapse {
    display: none;
  }
}

@media (prefers-reduced-motion: reduce) {
  .app-sidebar,
  .sidebar-link {
    transition: none;
  }
}
</style>
