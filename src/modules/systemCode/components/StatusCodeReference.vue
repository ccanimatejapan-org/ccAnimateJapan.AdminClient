<script setup>
import { computed, ref } from 'vue'
import { STATUS_CODE_GROUPS, filterStatusCodeGroups } from '@/modules/systemCode/utils/statusCodeReference'

// 「狀態碼參考」分頁（唯讀）：11 組寫在程式邏輯裡的狀態碼，只給查。資料見 utils/statusCodeReference.js。
const keyword = ref('')

const visibleGroups = computed(() => filterStatusCodeGroups(STATUS_CODE_GROUPS, keyword.value))
</script>

<template>
  <div class="status-reference">
    <div class="status-reference__heading">
      <div class="status-reference__title">
        <h2>狀態碼參考</h2>
        <p>
          這些值存在資料庫，但意義寫在程式裡（例如訂單狀態 4 起商品鎖定、報表只算特定狀態），所以這裡只能查詢、不能修改。
          要調整請找工程師，並同步後端 <code>docs/STATUS_CODES.md</code>。
        </p>
      </div>
      <span class="status-reference__badge">唯讀</span>
    </div>

    <div class="status-reference__toolbar">
      <input
        v-model="keyword"
        class="status-reference__search"
        type="search"
        placeholder="搜尋狀態名稱、欄位或值，例如：流團、orderStatus、5"
        aria-label="搜尋狀態碼"
      />
      <span class="status-reference__total">
        {{ visibleGroups.length }} / {{ STATUS_CODE_GROUPS.length }} 組
      </span>
    </div>

    <p v-if="!visibleGroups.length" class="status-reference__empty">沒有符合「{{ keyword.trim() }}」的狀態碼。</p>

    <div v-else class="status-reference__grid">
      <section
        v-for="group in visibleGroups"
        :key="group.key"
        class="status-group"
        :aria-labelledby="`status-group-${group.key}`"
      >
        <header class="status-group__header">
          <h3 :id="`status-group-${group.key}`">{{ group.title }}</h3>
          <code class="status-group__field">{{ group.field }}</code>
        </header>
        <p class="status-group__description">{{ group.description }}</p>

        <div class="status-group__table-wrap">
          <table class="status-group__table">
            <thead>
              <tr>
                <th scope="col">值</th>
                <th scope="col">顯示名稱</th>
                <th scope="col">說明</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="row in group.rows" :key="String(row.value)">
                <td>
                  <code class="status-group__value">{{ row.value }}</code>
                </td>
                <td class="status-group__label">
                  {{ row.label }}
                  <span v-if="row.value === group.defaultValue" class="status-group__default">預設</span>
                </td>
                <td class="status-group__note">{{ row.note || '—' }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </div>
  </div>
</template>

<style scoped>
.status-reference {
  position: relative;
  z-index: 1;
  display: grid;
  gap: 14px;
}

.status-reference__heading {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  border-bottom: 1px solid #e4dced;
  padding-bottom: 16px;
}

.status-reference__title {
  min-width: 0;
}

.status-reference__title h2 {
  margin: 0;
  color: #1e1033;
  font-size: 1.35rem;
  line-height: 1.25;
}

.status-reference__title p {
  max-width: 72ch;
  margin: 6px 0 0;
  color: #5c4e6e;
  font-size: 0.9rem;
  font-weight: 650;
  line-height: 1.6;
}

.status-reference__title code {
  border-radius: 4px;
  background: #eee8f4;
  color: #3b0764;
  font-size: 0.82rem;
  padding: 1px 5px;
}

.status-reference__badge {
  flex: 0 0 auto;
  border: 1px solid #c9bdd6;
  border-radius: 999px;
  background: #f4f0f8;
  color: #4c1d95;
  font-size: 0.8rem;
  font-weight: 850;
  letter-spacing: 0.04em;
  padding: 4px 12px;
}

.status-reference__toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
}

.status-reference__search {
  min-width: 0;
  min-height: 40px;
  flex: 1 1 260px;
  border: 1px solid #b9adc8;
  border-radius: 10px;
  background: #ffffff;
  color: #1e1033;
  font: inherit;
  padding: 0 12px;
}

.status-reference__search:focus {
  border-color: #5b21b6;
  outline: none;
  box-shadow: 0 0 0 3px rgb(91 33 182 / 16%);
}

.status-reference__total {
  margin-left: auto;
  color: #6f6280;
  font-size: 0.84rem;
  font-weight: 750;
  white-space: nowrap;
}

.status-reference__empty {
  margin: 0;
  border: 1px dashed #c9bdd6;
  border-radius: 12px;
  background: #faf8fc;
  color: #5c4e6e;
  font-weight: 650;
  padding: 22px 16px;
  text-align: center;
}

.status-reference__grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 440px), 1fr));
  align-items: start;
  gap: 14px;
}

.status-group {
  display: grid;
  min-width: 0;
  gap: 8px;
  border: 1px solid #ddd3e8;
  border-top: 3px solid #7a5bb0;
  border-radius: 12px;
  background: #ffffff;
  padding: 14px;
}

.status-group__header {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 4px 10px;
}

.status-group__header h3 {
  margin: 0;
  color: #1e1033;
  font-size: 1.05rem;
}

.status-group__field {
  color: #6f6280;
  font-size: 0.78rem;
  overflow-wrap: anywhere;
}

.status-group__description {
  margin: 0;
  color: #5c4e6e;
  font-size: 0.84rem;
  font-weight: 600;
  line-height: 1.55;
}

.status-group__table-wrap {
  min-width: 0;
  overflow-x: auto;
}

.status-group__table {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.86rem;
}

.status-group__table th {
  border-bottom: 1px solid #e4dced;
  color: #6f6280;
  font-size: 0.76rem;
  font-weight: 800;
  letter-spacing: 0.04em;
  padding: 6px 8px;
  text-align: left;
  white-space: nowrap;
}

.status-group__table td {
  border-bottom: 1px solid #f0ebf5;
  color: #2b1d40;
  padding: 7px 8px;
  vertical-align: top;
}

.status-group__table tr:last-child td {
  border-bottom: 0;
}

.status-group__value {
  display: inline-block;
  min-width: 26px;
  border-radius: 6px;
  background: #f4f0f8;
  color: #3b0764;
  font-size: 0.8rem;
  font-weight: 700;
  padding: 1px 6px;
  text-align: center;
  white-space: nowrap;
}

.status-group__label {
  font-weight: 750;
  white-space: nowrap;
}

.status-group__default {
  margin-left: 6px;
  border-radius: 999px;
  background: #4c1d95;
  color: #ffffff;
  font-size: 0.7rem;
  font-weight: 800;
  padding: 1px 7px;
}

.status-group__note {
  color: #6f6280;
  font-weight: 600;
}

@media (max-width: 720px) {
  .status-reference__heading {
    flex-direction: column;
  }

  .status-reference__total {
    margin-left: 0;
  }
}
</style>
