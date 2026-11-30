<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { listOrders } from '@/modules/order/api/orderApi'
import { listCustomers } from '@/modules/customer/api/customerApi'
import {
  SEARCH_DEBOUNCE_MS,
  SEARCH_KEYWORD_MAX_LENGTH,
  SEARCH_RESULT_LIMIT,
  SEARCH_RESULT_TYPES,
  buildSearchResultGroups,
  moveActiveIndex,
  normalizeSearchKeyword,
} from '@/modules/search/utils/globalSearch'

// Ctrl K 全域搜尋視窗（由 DefaultLayout 開關）。邊打邊查訂單與顧客，↑ ↓ 選擇、Enter 前往、Esc 關閉（畫面上不放操作說明）。
const emit = defineEmits(['close'])
const router = useRouter()

const inputEl = ref(null)
const keywordInput = ref('')
const searchedKeyword = ref('')
const groups = ref([])
const isSearching = ref(false)
const errorMessage = ref('')
const partialMessage = ref('')
const activeIndex = ref(-1)

const flatResults = computed(() => groups.value.flatMap((group) => group.items))
const activeResult = computed(() => flatResults.value[activeIndex.value] || null)
const keyword = computed(() => normalizeSearchKeyword(keywordInput.value))
const hasNoResults = computed(() =>
  Boolean(searchedKeyword.value) && !isSearching.value && !errorMessage.value && flatResults.value.length === 0,
)
const isResultLimited = computed(() => groups.value.some((group) => group.items.length >= SEARCH_RESULT_LIMIT))

const optionId = (result) => `global-search-option-${result.key}`
const indexOfResult = (result) => flatResults.value.indexOf(result)

let debounceTimer = null
let searchToken = 0
let previouslyFocused = null

const runSearch = async (value) => {
  const token = ++searchToken
  isSearching.value = true
  errorMessage.value = ''
  partialMessage.value = ''

  const [ordersResult, customersResult] = await Promise.allSettled([
    listOrders({ page: 1, pageSize: SEARCH_RESULT_LIMIT, keyword: value, silent: true }),
    listCustomers({ page: 1, pageSize: SEARCH_RESULT_LIMIT, keyword: value, silent: true }),
  ])
  if (token !== searchToken) return

  const failed = [ordersResult, customersResult].filter((result) => result.status === 'rejected')
  if (failed.length === 2) {
    groups.value = []
    errorMessage.value = failed[0].reason?.message || '搜尋失敗，請稍後再試'
  } else {
    groups.value = buildSearchResultGroups({
      orders: ordersResult.status === 'fulfilled' ? ordersResult.value?.items : [],
      customers: customersResult.status === 'fulfilled' ? customersResult.value?.items : [],
    })
    if (ordersResult.status === 'rejected') partialMessage.value = '訂單搜尋失敗，只顯示顧客結果'
    if (customersResult.status === 'rejected') partialMessage.value = '顧客搜尋失敗，只顯示訂單結果'
  }

  searchedKeyword.value = value
  activeIndex.value = flatResults.value.length > 0 ? 0 : -1
  isSearching.value = false
}

watch(keyword, (value) => {
  if (debounceTimer) clearTimeout(debounceTimer)
  if (!value) {
    // 清空時讓途中的查詢作廢
    searchToken += 1
    isSearching.value = false
    groups.value = []
    searchedKeyword.value = ''
    errorMessage.value = ''
    partialMessage.value = ''
    activeIndex.value = -1
    return
  }
  debounceTimer = setTimeout(() => runSearch(value), SEARCH_DEBOUNCE_MS)
})

const close = () => emit('close')

let hasNavigated = false

const openResult = (result) => {
  if (!result) return
  hasNavigated = true
  close()
  router.push(result.to)
}

const scrollActiveIntoView = async () => {
  await nextTick()
  if (!activeResult.value) return
  document.getElementById(optionId(activeResult.value))?.scrollIntoView({ block: 'nearest' })
}

const onInputKeydown = (event) => {
  if (event.isComposing) return
  if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
    event.preventDefault()
    activeIndex.value = moveActiveIndex(activeIndex.value, event.key === 'ArrowDown' ? 1 : -1, flatResults.value.length)
    scrollActiveIntoView()
  } else if (event.key === 'Enter') {
    event.preventDefault()
    openResult(activeResult.value)
  }
}

// 捕獲階段處理 Esc 並停止傳遞：只關搜尋視窗，不連帶關掉底下的明細抽屜等
const onDocumentKeydown = (event) => {
  if (event.key === 'Escape') {
    event.preventDefault()
    event.stopPropagation()
    close()
  }
}

onMounted(() => {
  previouslyFocused = document.activeElement
  document.addEventListener('keydown', onDocumentKeydown, true)
  inputEl.value?.focus()
})

onBeforeUnmount(() => {
  if (debounceTimer) clearTimeout(debounceTimer)
  searchToken += 1
  document.removeEventListener('keydown', onDocumentKeydown, true)
  // 關閉（沒有前往結果）時把焦點還給打開前的元素；前往結果的話交給新頁面
  if (!hasNavigated && previouslyFocused instanceof HTMLElement && previouslyFocused.isConnected) {
    previouslyFocused.focus()
  }
})
</script>

<template>
  <div class="search-backdrop" @mousedown.self="close">
    <section class="search-dialog" role="dialog" aria-modal="true" aria-label="全域搜尋">
      <div class="search-input-row">
        <svg class="search-input-icon" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14Z" />
          <path d="m20 20-4-4" />
        </svg>
        <input
          ref="inputEl"
          v-model="keywordInput"
          class="search-input"
          type="search"
          role="combobox"
          aria-autocomplete="list"
          aria-controls="global-search-results"
          :aria-expanded="flatResults.length > 0"
          :aria-activedescendant="activeResult ? optionId(activeResult) : undefined"
          :maxlength="SEARCH_KEYWORD_MAX_LENGTH"
          autocomplete="off"
          placeholder="搜尋訂單編號、#訂單 ID、訂購人、LINE 名稱、Email、顧客電話"
          @keydown="onInputKeydown"
        />
        <kbd class="search-kbd">Esc</kbd>
      </div>

      <div
        id="global-search-results"
        class="search-results"
        :class="{ 'is-empty': !keyword }"
        role="listbox"
        aria-label="搜尋結果"
      >
        <p v-if="keyword && isSearching && flatResults.length === 0" class="search-state" aria-live="polite">搜尋中…</p>
        <p v-else-if="errorMessage" class="search-state search-state--error" role="alert">{{ errorMessage }}</p>
        <p v-else-if="hasNoResults" class="search-state">找不到「{{ searchedKeyword }}」相關的訂單或顧客。</p>

        <template v-for="group in groups" :key="group.type">
          <p class="search-group-label" role="presentation">{{ group.label }}</p>
          <button
            v-for="result in group.items"
            :id="optionId(result)"
            :key="result.key"
            type="button"
            role="option"
            tabindex="-1"
            class="search-result"
            :class="[
              `search-result--${result.type}`,
              { 'is-active': activeResult === result },
            ]"
            :aria-selected="activeResult === result"
            @mousemove="activeIndex = indexOfResult(result)"
            @click="openResult(result)"
          >
            <span class="search-result__icon" aria-hidden="true">
              {{ result.type === SEARCH_RESULT_TYPES.ORDER ? '單' : '客' }}
            </span>
            <span class="search-result__body">
              <span class="search-result__title">{{ result.title }}</span>
              <span v-if="result.subtitle" class="search-result__subtitle">{{ result.subtitle }}</span>
            </span>
            <span class="search-result__meta">{{ result.meta }}</span>
          </button>
        </template>

        <p v-if="partialMessage" class="search-state search-state--warning">{{ partialMessage }}</p>
      </div>

      <!-- 只在某一類剛好列滿（可能還有更多）時才提醒 -->
      <p v-if="isResultLimited" class="search-footer">每類只列前 {{ SEARCH_RESULT_LIMIT }} 筆，更多請到訂單 / 顧客頁搜尋。</p>
    </section>
  </div>
</template>

<style scoped>
.search-backdrop {
  position: fixed;
  inset: 0;
  z-index: 60;
  display: flex;
  align-items: flex-start;
  justify-content: center;
  background: rgb(19 32 28 / 46%);
  padding: 12vh 16px 24px;
}

.search-dialog {
  display: grid;
  width: min(100%, 640px);
  max-height: 76vh;
  grid-template-rows: auto minmax(0, 1fr) auto;
  overflow: hidden;
  border: 1px solid #eaded2;
  border-radius: 16px;
  background: #ffffff;
  box-shadow: 0 28px 80px rgb(43 33 26 / 28%);
}

.search-input-row {
  display: flex;
  align-items: center;
  gap: 10px;
  border-bottom: 1px solid #f0e5dc;
  padding: 0 16px;
}

.search-input-icon {
  width: 20px;
  height: 20px;
  flex: 0 0 auto;
  fill: none;
  stroke: #8d8178;
  stroke-linecap: round;
  stroke-width: 2;
}

.search-input {
  min-width: 0;
  min-height: 56px;
  flex: 1 1 auto;
  border: 0;
  background: transparent;
  color: #13201c;
  font: inherit;
  font-size: 1rem;
  outline: none;
}

.search-kbd,
.search-result__meta {
  flex: 0 0 auto;
  white-space: nowrap;
}

.search-kbd {
  border: 1px solid #e2d6c8;
  border-radius: 6px;
  background: #faf6f1;
  color: #7a6d63;
  font-family: inherit;
  font-size: 0.74rem;
  font-weight: 700;
  padding: 2px 6px;
}

.search-results {
  overflow-y: auto;
  padding: 6px;
}

/* 還沒輸入關鍵字：只剩輸入列，不留空白 */
.search-results.is-empty {
  padding: 0;
}

.search-state {
  margin: 0;
  color: #7a6d63;
  font-size: 0.9rem;
  padding: 18px 12px;
  text-align: center;
}

.search-state--error {
  color: #b23b2a;
  font-weight: 700;
}

.search-state--warning {
  color: #9a5a1a;
  padding: 10px 12px;
}

.search-group-label {
  margin: 0;
  color: #8d8178;
  font-size: 0.76rem;
  font-weight: 800;
  letter-spacing: 0.06em;
  padding: 10px 10px 4px;
}

.search-result {
  display: flex;
  width: 100%;
  align-items: center;
  gap: 12px;
  border: 0;
  border-radius: 10px;
  background: transparent;
  color: #13201c;
  cursor: pointer;
  font: inherit;
  padding: 9px 10px;
  text-align: left;
}

.search-result.is-active {
  background: #fbf1e6;
}

.search-result__icon {
  display: grid;
  width: 32px;
  height: 32px;
  flex: 0 0 auto;
  place-items: center;
  border-radius: 9px;
  font-size: 0.8rem;
  font-weight: 850;
}

.search-result--order .search-result__icon {
  background: #fff1df;
  color: #a86b33;
}

.search-result--customer .search-result__icon {
  background: #efe5da;
  color: #432818;
}

.search-result__body {
  display: grid;
  min-width: 0;
  flex: 1 1 auto;
  gap: 2px;
}

.search-result__title,
.search-result__subtitle {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.search-result__title {
  font-weight: 800;
}

.search-result__subtitle {
  color: #7a6d63;
  font-size: 0.82rem;
}

.search-result__meta {
  color: #7a6d63;
  font-size: 0.8rem;
  font-weight: 700;
}

.search-footer {
  margin: 0;
  border-top: 1px solid #f0e5dc;
  background: #fffdf9;
  color: #8d8178;
  font-size: 0.78rem;
  padding: 8px 16px;
}

@media (max-width: 560px) {
  .search-backdrop {
    padding-top: 16px;
  }

  .search-result__meta {
    display: none;
  }
}
</style>
