<script setup>
import { computed, reactive, ref } from 'vue'
import AppButton from '@/shared/components/AppButton.vue'
import CustomSelect from '@/shared/components/CustomSelect.vue'
import MessageBlock from '@/shared/components/MessageBlock.vue'
import { formatNumber } from '@/shared/utils/format'
import { searchCouponRecipients } from '@/modules/coupon/api/couponApi'
import { formatTaiwanDate } from '@/modules/coupon/utils/couponDisplay'
import { COUPON_LIMITS, buildRecipientQuery, createEmptyRecipientFilters } from '@/modules/coupon/utils/couponForm'

// 發券時挑會員（畫面 A3 上半）：上面是模糊搜尋（姓名、LINE 名稱、電話、email，和顧客列表同一套），
// 下面是加入日期、生日月份、下單數；可單用或一起用（同時符合）。結果勾選後加進「發給」，
// 換條件再搜尋時已勾的會保留（勾選狀態由父層的 selectedIds 決定）。
const props = defineProps({
  selectedIds: {
    type: Array,
    required: true,
  },
})

const emit = defineEmits(['toggle', 'select-all', 'unselect-all'])

const MONTHS = Array.from({ length: 12 }, (_, index) => index + 1)

const filters = reactive(createEmptyRecipientFilters())
const isMonthOpen = ref(false)
const result = ref(null)
const isSearching = ref(false)
const errorMessage = ref('')
let searchToken = 0

const selectMonth = (month) => {
  filters.birthMonth = month
  isMonthOpen.value = false
}

const selectedIdSet = computed(() => new Set(props.selectedIds))
const items = computed(() => result.value?.items || [])
const checkedCount = computed(() => items.value.filter((item) => selectedIdSet.value.has(item.id)).length)
const allChecked = computed(() => items.value.length > 0 && checkedCount.value === items.value.length)

const search = async () => {
  const { error, query } = buildRecipientQuery(filters)
  errorMessage.value = error
  if (error) return

  const token = ++searchToken
  isSearching.value = true
  try {
    const response = await searchCouponRecipients(query)
    if (token !== searchToken) return
    result.value = response
  } catch (err) {
    if (token !== searchToken) return
    errorMessage.value = err?.message || '搜尋會員失敗。'
  } finally {
    if (token === searchToken) isSearching.value = false
  }
}

const resetFilters = () => {
  Object.assign(filters, createEmptyRecipientFilters())
  result.value = null
  errorMessage.value = ''
}

const toggleAll = () => {
  if (allChecked.value) emit('unselect-all', items.value)
  else emit('select-all', items.value)
}

const formatBirthday = (birthday) => (birthday ? formatTaiwanDate(birthday).slice(5) : '')
</script>

<template>
  <div class="recipient-picker">
    <form class="recipient-picker__filters" novalidate @submit.prevent="search">
      <label class="coupon-field">
        <span>搜尋會員（模糊搜尋：姓名、LINE 名稱、電話、email，打一部分就好）</span>
        <input
          v-model="filters.keyword"
          type="search"
          placeholder="例如「小明」「0912」「mingming」（可留空）"
        />
      </label>
      <p class="coupon-note">可以只用搜尋、只用下面的條件，或兩個一起用（同時符合）。</p>

      <div class="coupon-field-row">
        <label class="coupon-field">
          <span>加入日期（起）</span>
          <input v-model="filters.joinedFrom" type="date" />
        </label>
        <label class="coupon-field">
          <span>加入日期（迄）</span>
          <input v-model="filters.joinedTo" type="date" />
        </label>
      </div>

      <div class="coupon-field-row">
        <div class="coupon-field">
          <span>生日月份</span>
          <CustomSelect
            :label="filters.birthMonth ? `${filters.birthMonth} 月` : '不限'"
            :open="isMonthOpen"
            tone="coupons"
            @toggle="isMonthOpen = !isMonthOpen"
          >
            <button class="custom-select-option" type="button" role="option" @click="selectMonth('')">不限</button>
            <button
              v-for="month in MONTHS"
              :key="month"
              class="custom-select-option"
              type="button"
              role="option"
              :aria-selected="filters.birthMonth === String(month)"
              @click="selectMonth(String(month))"
            >
              {{ month }} 月
            </button>
          </CustomSelect>
        </div>
        <div class="coupon-field" role="group" aria-labelledby="recipient-orders-label">
          <span id="recipient-orders-label">下單數（沒取消的）</span>
          <span class="recipient-picker__range">
            <input v-model="filters.minOrders" type="number" inputmode="numeric" min="0" step="1" placeholder="至少" aria-label="下單數至少" />
            <span aria-hidden="true">～</span>
            <input v-model="filters.maxOrders" type="number" inputmode="numeric" min="0" step="1" placeholder="最多" aria-label="下單數最多" />
          </span>
        </div>
      </div>

      <div class="recipient-picker__actions">
        <AppButton pill :disabled="isSearching" @click="resetFilters">清除條件</AppButton>
        <AppButton pill type="submit" variant="primary" icon="search" :disabled="isSearching" :aria-busy="isSearching">
          {{ isSearching ? '搜尋中...' : '搜尋' }}
        </AppButton>
      </div>
    </form>

    <MessageBlock v-if="errorMessage" tone="error">{{ errorMessage }}</MessageBlock>

    <template v-if="result">
      <MessageBlock v-if="result.tooMany" tone="error">
        符合 {{ formatNumber(result.totalCount) }} 位，超過一次發券上限 {{ formatNumber(result.limit || COUPON_LIMITS.MAX_ISSUE_RECIPIENTS) }} 位，請縮小條件。
      </MessageBlock>
      <p v-else-if="!items.length" class="coupon-empty-inline">沒有符合條件的會員（停用的會員不會列出）。</p>
      <template v-else>
        <div class="recipient-picker__summary">
          <span>
            符合 {{ formatNumber(result.totalCount) }} 位，已勾 {{ formatNumber(checkedCount) }} 位
            <small>（停用的會員不列出；沒填生日的人不會被生日條件選到）</small>
          </span>
          <button class="recipient-picker__toggle-all" type="button" @click="toggleAll">
            {{ allChecked ? '取消勾選這些人' : `全部勾選（${formatNumber(items.length)} 位）` }}
          </button>
        </div>
        <ul class="recipient-picker__list">
          <li v-for="item in items" :key="item.id">
            <label>
              <input
                type="checkbox"
                :checked="selectedIdSet.has(item.id)"
                @change="$emit('toggle', item, $event.target.checked)"
              />
              <span class="recipient-picker__name">
                {{ item.name || item.displayName || `會員 #${item.id}` }}
                <small>
                  #{{ item.id }}<template v-if="item.name && item.displayName">．{{ item.displayName }}</template>．加入
                  {{ formatTaiwanDate(item.createdAt) || '—' }}<template v-if="item.birthday">．生日 {{ formatBirthday(item.birthday) }}</template>．{{ formatNumber(item.orderCount) }} 張
                </small>
              </span>
            </label>
          </li>
        </ul>
      </template>
    </template>
  </div>
</template>

<style scoped lang="scss" src="../styles/coupon-dialog.scss"></style>
<style scoped lang="scss">
.recipient-picker {
  display: grid;
  gap: 12px;
  border: 1px solid #f0dde6;
  border-radius: 14px;
  background: #fffafc;
  padding: 14px;
}

.recipient-picker__filters {
  display: grid;
  gap: 10px;
}

.recipient-picker__range {
  display: flex;
  align-items: center;
  gap: 8px;
}

.recipient-picker__actions {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
}

.recipient-picker__summary {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  color: #5e1f3c;
  font-size: 0.9rem;
  font-weight: 750;
}

.recipient-picker__summary small {
  color: #7b5a69;
  font-weight: 600;
}

.recipient-picker__toggle-all {
  border: 1px solid #e3c3d1;
  border-radius: 999px;
  background: #ffffff;
  color: #8a3459;
  cursor: pointer;
  font: inherit;
  font-size: 0.85rem;
  font-weight: 800;
  padding: 4px 12px;
}

.recipient-picker__toggle-all:hover {
  border-color: #a8456f;
  background: #fbf1f5;
}

.recipient-picker__list {
  display: grid;
  max-height: 260px;
  overflow: auto;
  gap: 4px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.recipient-picker__list label {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  border-radius: 10px;
  cursor: pointer;
  padding: 8px 10px;
}

.recipient-picker__list label:hover {
  background: #fbf1f5;
}

.recipient-picker__list input {
  width: 18px;
  height: 18px;
  flex: 0 0 auto;
  margin-top: 2px;
  accent-color: #a8456f;
}

.recipient-picker__name {
  color: #2b1720;
  font-weight: 750;
  overflow-wrap: anywhere;
}

.recipient-picker__name small {
  color: #7b5a69;
  font-size: 0.8rem;
  font-weight: 600;
}

.coupon-empty-inline {
  margin: 0;
  color: #7b5a69;
  font-size: 0.9rem;
  font-weight: 650;
}
</style>
