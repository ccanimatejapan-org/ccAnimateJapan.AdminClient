<script setup>
// 頁面上方的麵包屑：items = [{ label, to? }]，最後一項是目前頁面（不是連結）。
// `to` 直接交給 router-link（可用 { name: ROUTE_NAMES.xxx }），不依賴瀏覽器上一頁。
defineProps({
  items: {
    type: Array,
    required: true,
  },
  accent: {
    type: String,
    default: '#277867',
  },
})
</script>

<template>
  <nav class="app-breadcrumbs" aria-label="目前位置" :style="{ '--breadcrumb-accent': accent }">
    <ol>
      <li v-for="(item, index) in items" :key="`${index}-${item.label}`">
        <router-link v-if="item.to && index < items.length - 1" :to="item.to">{{ item.label }}</router-link>
        <span v-else :aria-current="index === items.length - 1 ? 'page' : undefined">{{ item.label }}</span>
      </li>
    </ol>
  </nav>
</template>

<style scoped>
.app-breadcrumbs ol {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 0;
  margin: 0;
  padding: 0;
  list-style: none;
  color: #6b6058;
  font-size: 0.88rem;
  font-weight: 700;
}

.app-breadcrumbs li {
  display: inline-flex;
  min-width: 0;
  align-items: center;
}

.app-breadcrumbs li + li::before {
  content: '/';
  margin: 0 8px;
  color: #b9aea4;
}

.app-breadcrumbs a {
  border-radius: 4px;
  color: var(--breadcrumb-accent);
  text-decoration: underline;
  text-decoration-color: transparent;
  text-underline-offset: 3px;
}

.app-breadcrumbs a:hover {
  text-decoration-color: currentColor;
}

.app-breadcrumbs a:focus-visible {
  outline: 2px solid var(--breadcrumb-accent);
  outline-offset: 2px;
}

.app-breadcrumbs [aria-current='page'] {
  color: #2c2926;
  overflow-wrap: anywhere;
}
</style>
