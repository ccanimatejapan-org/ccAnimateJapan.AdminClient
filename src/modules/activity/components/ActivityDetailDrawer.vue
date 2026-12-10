<script setup>
import { computed } from 'vue'
import DetailDrawer from '@/shared/components/DetailDrawer.vue'
import ActionIcon from '@/shared/components/ActionIcon.vue'
import ActivityPointsSection from '@/modules/activity/components/ActivityPointsSection.vue'
import { getActivityShippingDetails } from '@/modules/activity/utils/activityDetail'
import {
  getActivityStatusBadgeClass,
  getGroupBuyBadgeClass,
  getPreOrderBadgeClass,
} from '@/modules/activity/utils/activityBadges'

// 活動詳細資料：表格收起來的欄位都在這裡（地址、運費 / 開團、類型、動漫、官方出貨期間、備註），最後是集點（發放本活動點數）
const props = defineProps({
  activity: {
    type: Object,
    required: true,
  },
  getActivityTypeName: {
    type: Function,
    required: true,
  },
  getAnimateTypeName: {
    type: Function,
    required: true,
  },
  sanitizeHtml: {
    type: Function,
    required: true,
  },
  stripHtml: {
    type: Function,
    required: true,
  },
  hasPrevious: {
    type: Boolean,
    default: false,
  },
  hasNext: {
    type: Boolean,
    default: false,
  },
  positionLabel: {
    type: String,
    default: '',
  },
})

defineEmits(['close', 'previous', 'next', 'edit', 'copy', 'copy-form-link', 'manage-products'])

const shippingDetails = computed(() => getActivityShippingDetails(props.activity))
const hasInfo = computed(() => Boolean(props.stripHtml(props.activity.info)))
</script>

<template>
  <DetailDrawer
    :title="activity.name || '未命名活動'"
    :eyebrow="`活動 #${activity.id}`"
    accent="#b84d55"
    labelled-by-id="activity-detail-title"
    :has-previous="hasPrevious"
    :has-next="hasNext"
    :position-label="positionLabel"
    @close="$emit('close')"
    @previous="$emit('previous')"
    @next="$emit('next')"
  >
    <img class="activity-detail-image" :src="activity.image" :alt="activity.name || '活動圖片'" />

    <div class="activity-detail-badges">
      <span class="type-badge status-badge" :class="getActivityStatusBadgeClass(activity.status)">
        {{ activity.statusText }}
      </span>
      <span class="type-badge preorder-badge" :class="getPreOrderBadgeClass(activity)">
        {{ activity.preOrderText }}
      </span>
      <span
        v-if="activity.isPreOrder"
        class="type-badge groupbuy-badge"
        :class="getGroupBuyBadgeClass(activity.groupBuyStatus)"
      >
        {{ activity.groupBuyStatusText }}
      </span>
    </div>

    <section class="activity-detail-section" aria-labelledby="activity-detail-basic">
      <h3 id="activity-detail-basic">基本資料</h3>
      <dl class="activity-detail-list">
        <div>
          <dt>活動期間</dt>
          <dd>{{ activity.activityStartDate || '-' }} ~ {{ activity.activityEndDate || '-' }}</dd>
        </div>
        <div v-if="activity.isPreOrder">
          <dt>官方出貨期間</dt>
          <dd>{{ activity.officialShippingStartDate || '-' }} ~ {{ activity.officialShippingEndDate || '-' }}</dd>
        </div>
        <div>
          <dt>活動地址</dt>
          <dd>{{ activity.address || '-' }}</dd>
        </div>
        <div>
          <dt>活動類型</dt>
          <dd>{{ getActivityTypeName(activity.activityTypeId) }}</dd>
        </div>
        <div>
          <dt>動漫</dt>
          <dd>{{ getAnimateTypeName(activity.animateTypeId) }}</dd>
        </div>
      </dl>
    </section>

    <section v-if="shippingDetails.length" class="activity-detail-section" aria-labelledby="activity-detail-shipping">
      <h3 id="activity-detail-shipping">運費與開團</h3>
      <dl class="activity-detail-list">
        <div v-for="row in shippingDetails" :key="row.label">
          <dt>{{ row.label }}</dt>
          <dd>{{ row.value }}</dd>
        </div>
      </dl>
    </section>

    <section class="activity-detail-section" aria-labelledby="activity-detail-info">
      <h3 id="activity-detail-info">備註</h3>
      <div v-if="hasInfo" class="activity-detail-note" v-html="sanitizeHtml(activity.info)"></div>
      <p v-else class="activity-detail-empty">沒有備註</p>
    </section>

    <ActivityPointsSection :activity-id="Number(activity.id)" :activity-name="activity.name || ''" />

    <template #actions>
      <button
        class="drawer-action drawer-action--primary"
        type="button"
        title="編輯活動"
        aria-label="編輯活動"
        @click="$emit('edit', activity)"
      >
        <ActionIcon name="edit" />
      </button>
      <!-- 商品管理用商品模組的綠色（#277867），跟活動紅的其他動作區隔 -->
      <button
        class="drawer-action drawer-action--primary"
        style="--drawer-accent: #277867"
        type="button"
        title="商品管理"
        aria-label="商品管理"
        @click="$emit('manage-products', activity)"
      >
        <ActionIcon name="products" />
      </button>
      <button class="drawer-action" type="button" title="複製活動" aria-label="複製活動" @click="$emit('copy', activity)">
        <ActionIcon name="copy" />
      </button>
      <button
        class="drawer-action"
        type="button"
        title="複製表單連結"
        aria-label="複製表單連結"
        @click="$emit('copy-form-link', activity)"
      >
        <ActionIcon name="link" />
      </button>
    </template>
  </DetailDrawer>
</template>

<style scoped lang="scss" src="../styles/activity-badges.scss"></style>

<style scoped>
.activity-detail-image {
  display: block;
  width: 100%;
  max-width: 100%;
  aspect-ratio: 16 / 9;
  border: 1px solid #eaded2;
  border-radius: 12px;
  background: #e8eee9;
  object-fit: cover;
}

.activity-detail-badges {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.activity-detail-section {
  display: grid;
  gap: 8px;
}

.activity-detail-section h3 {
  margin: 0;
  color: #8f3f47;
  font-size: 0.82rem;
  font-weight: 900;
  letter-spacing: 0.06em;
}

.activity-detail-list {
  display: grid;
  margin: 0;
  border: 1px solid #f0e7df;
  border-radius: 12px;
  background: #fffdf9;
}

.activity-detail-list > div {
  display: grid;
  grid-template-columns: 7.5em minmax(0, 1fr);
  gap: 12px;
  padding: 10px 14px;
}

.activity-detail-list > div + div {
  border-top: 1px solid #f4ede6;
}

.activity-detail-list dt {
  color: #6b6058;
  font-size: 0.86rem;
  font-weight: 700;
}

.activity-detail-list dd {
  min-width: 0;
  margin: 0;
  color: #13201c;
  font-size: 0.92rem;
  font-weight: 750;
  overflow-wrap: anywhere;
}

.activity-detail-note {
  border: 1px solid #f0e7df;
  border-radius: 12px;
  background: #fffdf9;
  color: #384942;
  font-size: 0.92rem;
  line-height: 1.7;
  overflow-wrap: anywhere;
  padding: 12px 14px;
}

.activity-detail-note :deep(p),
.activity-detail-note :deep(div) {
  margin: 0 0 8px;
}

.activity-detail-note :deep(ul),
.activity-detail-note :deep(ol) {
  margin: 6px 0;
  padding-left: 22px;
}

.activity-detail-empty {
  margin: 0;
  color: #8a8f8c;
  font-size: 0.9rem;
}
</style>
