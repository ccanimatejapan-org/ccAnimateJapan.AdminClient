<script setup>
import { storeToRefs } from 'pinia'
import DashboardRecentOrders from '@/modules/dashboard/components/DashboardRecentOrders.vue'
import DashboardTodoPanel from '@/modules/dashboard/components/DashboardTodoPanel.vue'
import { useDashboardSummaryStore } from '@/modules/dashboard/stores/dashboardSummaryStore'
import { formatDashboardDate } from '@/modules/dashboard/utils/dashboardSummary'
import PageShell from '@/shared/components/PageShell.vue'

// 首頁＝今日待辦。功能入口都在左側選單，這裡只放要動手的事（登入者名稱在頁首，這裡不放歡迎詞）。
// 待辦數字由 DefaultLayout 輪詢（側欄徽章共用同一份），首頁只讀
const { summary, isLoaded, loadError } = storeToRefs(useDashboardSummaryStore())
const todayText = formatDashboardDate()
</script>

<template>
  <PageShell class="dashboard-page">
    <header class="dashboard-head">
      <h1>今日待辦</h1>
      <span class="dashboard-head__date">{{ todayText }}</span>
    </header>

    <DashboardTodoPanel :summary="summary" :is-loaded="isLoaded" :load-error="loadError">
      <template #aside>
        <DashboardRecentOrders :orders="summary.recentOrders" :is-loaded="isLoaded" :load-error="loadError" />
      </template>
    </DashboardTodoPanel>
  </PageShell>
</template>

<style scoped lang="scss">
.dashboard-page {
  gap: 18px;
}

/*
 * 寬螢幕（兩欄並排）：首頁剛好填滿視窗、整頁不捲動，各卡片清單在卡片內自己捲。
 * 117px＝頁首 61px（60 + 下框線 1）＋ .app-main 上下 padding 28px × 2（見 DefaultLayout）。
 * 視窗太矮時保留 560px 下限，避免卡片被壓到看不到內容（此時才允許整頁捲動）。
 * ≤ 1100px 兩欄改上下排，回到一般整頁捲動（清單高度上限見 dashboard-card.scss）。
 */
@media (min-width: 1101px) {
  .dashboard-page {
    height: max(560px, calc(100dvh - 117px));
    min-height: 0;
    grid-template-rows: auto minmax(0, 1fr);
  }
}

.dashboard-head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 4px 14px;
}

.dashboard-head h1 {
  margin: 0;
  color: #33433c;
  font-size: 1.4rem;
  font-weight: 700;
}

.dashboard-head__date {
  color: #59665f;
  font-size: 0.9rem;
  font-variant-numeric: tabular-nums;
}
</style>
