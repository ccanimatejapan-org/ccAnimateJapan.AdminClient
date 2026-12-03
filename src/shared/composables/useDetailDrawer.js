import { computed, ref, unref, watch } from 'vue'
import { findItemIndexById, getAdjacentItem } from '@/shared/utils/detailNavigation'

// 列表「點名稱開詳細資料」的狀態：只記 id，資料永遠從目前列表取，
// 所以列表重新載入後抽屜顯示的是最新資料；該筆不在列表裡了（被篩掉、刪除）就自動關閉。
export const useDetailDrawer = (items) => {
  const selectedId = ref(null)

  const resolvedItems = computed(() => unref(items) || [])
  const selectedIndex = computed(() => findItemIndexById(resolvedItems.value, selectedId.value))
  const selectedItem = computed(() =>
    selectedIndex.value >= 0 ? resolvedItems.value[selectedIndex.value] : null,
  )
  const isDetailOpen = computed(() => Boolean(selectedItem.value))
  const hasPrevious = computed(() => selectedIndex.value > 0)
  const hasNext = computed(
    () => selectedIndex.value >= 0 && selectedIndex.value < resolvedItems.value.length - 1,
  )
  const positionLabel = computed(() =>
    selectedIndex.value >= 0 ? `${selectedIndex.value + 1} / ${resolvedItems.value.length}` : '',
  )

  const openDetail = (item) => {
    selectedId.value = item?.id ?? null
  }

  const closeDetail = () => {
    selectedId.value = null
  }

  const showAdjacent = (step) => {
    const target = getAdjacentItem(resolvedItems.value, selectedId.value, step)
    if (target) selectedId.value = target.id
  }

  const showPrevious = () => showAdjacent(-1)
  const showNext = () => showAdjacent(1)

  watch(selectedItem, (item) => {
    if (!item && selectedId.value !== null) selectedId.value = null
  })

  return {
    selectedItem,
    isDetailOpen,
    hasPrevious,
    hasNext,
    positionLabel,
    openDetail,
    closeDetail,
    showPrevious,
    showNext,
  }
}
