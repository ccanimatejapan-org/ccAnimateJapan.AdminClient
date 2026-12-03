<script setup>
import DetailDrawer from '@/shared/components/DetailDrawer.vue'
import {
  getWishPoolDecisionBadgeClass,
  getWishPoolDecisionLabel,
  isSafeHttpUrl,
} from '@/modules/wishPool/utils/wishPoolDecisions'

// 許願詳細資料：列表收起來的編號、活動名稱、商品連結與大圖都在這裡；開團回覆按鈕由 WishPoolTable 放進 actions slot。
defineProps({
  item: {
    type: Object,
    required: true,
  },
  formatDateTime: {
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

defineEmits(['close', 'previous', 'next'])
</script>

<template>
  <DetailDrawer
    :title="item.activityName || item.animateTypeName || '許願'"
    :eyebrow="`許願 #${item.id}`"
    accent="#2f6f8f"
    labelled-by-id="wish-pool-detail-title"
    :has-previous="hasPrevious"
    :has-next="hasNext"
    :position-label="positionLabel"
    @close="$emit('close')"
    @previous="$emit('previous')"
    @next="$emit('next')"
  >
    <img
      v-if="item.productImageUrl"
      class="wp-detail-image"
      :src="item.productImageUrl"
      :alt="item.activityName || '許願商品圖片'"
    />
    <p v-else class="wp-detail-empty">未上傳商品圖片</p>

    <div>
      <span class="wp-decision-badge" :class="getWishPoolDecisionBadgeClass(item.groupBuyDecision)">
        {{ getWishPoolDecisionLabel(item.groupBuyDecision) }}
      </span>
    </div>

    <dl class="wp-detail-list">
      <div>
        <dt>作品</dt>
        <dd>{{ item.animateTypeName || '-' }}</dd>
      </div>
      <div>
        <dt>活動名稱</dt>
        <dd>{{ item.activityName || '-' }}</dd>
      </div>
      <div>
        <dt>商品連結</dt>
        <dd>
          <a
            v-if="isSafeHttpUrl(item.productUrl)"
            class="wp-detail-link"
            :href="item.productUrl"
            target="_blank"
            rel="noopener noreferrer"
          >
            {{ item.productUrl }}
          </a>
          <template v-else>-</template>
        </dd>
      </div>
      <div>
        <dt>支持數</dt>
        <dd>{{ item.reactionCount ?? 0 }}</dd>
      </div>
      <div>
        <dt>建立時間</dt>
        <dd>{{ formatDateTime(item.createdAt) }}</dd>
      </div>
    </dl>

    <template #actions>
      <slot name="actions" />
    </template>
  </DetailDrawer>
</template>

<style scoped>
.wp-detail-image {
  display: block;
  width: 100%;
  max-width: 100%;
  aspect-ratio: 4 / 3;
  border: 1px solid #c4d5de;
  border-radius: 12px;
  background: #e4f0f6;
  object-fit: cover;
}

.wp-detail-empty {
  margin: 0;
  color: #5a8a9e;
  font-size: 0.9rem;
}

.wp-decision-badge {
  display: inline-flex;
  min-height: 28px;
  align-items: center;
  border-radius: 999px;
  font-size: 0.84rem;
  font-weight: 850;
  padding: 3px 12px;
}

.wish-pool-badge--pending {
  border: 1px solid #b4ceda;
  background: #e4f0f6;
  color: #2a5d78;
}

.wish-pool-badge--opened {
  border: 1px solid #a3cbb8;
  background: #e8f5ee;
  color: #1d6048;
}

.wish-pool-badge--not-opened,
.wish-pool-badge--unknown {
  border: 1px solid #c4cdd4;
  background: #ecf0f3;
  color: #4b5e6b;
}

.wp-detail-list {
  display: grid;
  margin: 0;
  border: 1px solid #dce8ef;
  border-radius: 12px;
  background: #fbfdfe;
}

.wp-detail-list > div {
  display: grid;
  grid-template-columns: 6.5em minmax(0, 1fr);
  gap: 12px;
  padding: 10px 14px;
}

.wp-detail-list > div + div {
  border-top: 1px solid #e6eff4;
}

.wp-detail-list dt {
  color: #4b6d80;
  font-size: 0.86rem;
  font-weight: 700;
}

.wp-detail-list dd {
  min-width: 0;
  margin: 0;
  color: #13201c;
  font-size: 0.92rem;
  font-weight: 750;
  overflow-wrap: anywhere;
}

.wp-detail-link {
  color: #2f6f8f;
  text-decoration: underline;
  text-underline-offset: 3px;
}

.wp-detail-link:hover {
  color: #1b4d66;
}
</style>
