<script setup>
import { computed } from 'vue'
import DetailDrawer from '@/shared/components/DetailDrawer.vue'
import { formatDateTime } from '@/shared/utils/format'
import { sanitizeHtml, stripHtml } from '@/shared/utils/html'

// 商品詳細資料（活動商品頁與庫存管理共用）：ProductTable 收起來的欄位都在這裡。
// shared 不能 import 模組，所以商品類型名稱與台幣成本由頁面以函式傳入；操作按鈕放 actions slot。
const props = defineProps({
  product: {
    type: Object,
    required: true,
  },
  getProductTypeName: {
    type: Function,
    required: true,
  },
  getCostTwd: {
    type: Function,
    required: true,
  },
  formatCurrency: {
    type: Function,
    required: true,
  },
  showOrderedAmount: {
    type: Boolean,
    default: false,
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

const images = computed(() =>
  Array.isArray(props.product.images)
    ? props.product.images.map((image) => image?.productImageUrl).filter(Boolean)
    : [],
)
const hasInfo = computed(() => Boolean(stripHtml(props.product.info)))
const formatAmount = (value) => Number(value || 0).toLocaleString()
</script>

<template>
  <DetailDrawer
    :title="product.name || '未命名商品'"
    :eyebrow="`商品 #${product.id}`"
    accent="#277867"
    labelled-by-id="product-detail-title"
    :has-previous="hasPrevious"
    :has-next="hasNext"
    :position-label="positionLabel"
    @close="$emit('close')"
    @previous="$emit('previous')"
    @next="$emit('next')"
  >
    <div v-if="images.length" class="product-detail-images" :class="{ 'is-single': images.length === 1 }">
      <img
        v-for="(url, index) in images"
        :key="url"
        :src="url"
        :alt="`${product.name || '商品'} 圖片 ${index + 1}`"
        loading="lazy"
      />
    </div>
    <p v-else class="product-detail-empty">沒有商品圖片</p>

    <div class="product-detail-badges">
      <span class="product-detail-badge" :class="{ 'is-out': product.isOutStock }">
        {{ product.isOutStock ? '缺貨' : '尚有庫存' }}
      </span>
      <span class="product-detail-badge product-detail-badge--kind">
        {{ product.isPreOrder ? '預購' : '現貨' }}
      </span>
    </div>

    <section class="product-detail-section" aria-labelledby="product-detail-basic">
      <h3 id="product-detail-basic">基本資料</h3>
      <dl class="product-detail-list">
        <div v-if="product.activityName">
          <dt>所屬活動</dt>
          <dd>{{ product.activityName }}</dd>
        </div>
        <div>
          <dt>商品類型</dt>
          <dd>{{ getProductTypeName(product.productTypeId) }}</dd>
        </div>
        <div>
          <dt>更新時間</dt>
          <dd>{{ formatDateTime(product.updateAt || product.createdAt) }}</dd>
        </div>
      </dl>
    </section>

    <section class="product-detail-section" aria-labelledby="product-detail-price">
      <h3 id="product-detail-price">價格與庫存</h3>
      <dl class="product-detail-list">
        <div>
          <dt>售價</dt>
          <dd>{{ formatCurrency(product.price, 'NT$') }}</dd>
        </div>
        <div>
          <dt>台幣成本</dt>
          <dd>{{ formatCurrency(getCostTwd(product), 'NT$') }}</dd>
        </div>
        <div>
          <dt>日幣成本 / 匯率</dt>
          <dd>{{ formatCurrency(product.japanCost, '¥') }} × {{ product.rate ?? '-' }}</dd>
        </div>
        <div>
          <dt>庫存數量</dt>
          <dd>{{ formatAmount(product.amount) }}</dd>
        </div>
        <div v-if="showOrderedAmount">
          <dt>訂購數量</dt>
          <dd>{{ formatAmount(product.orderedAmount) }}</dd>
        </div>
      </dl>
    </section>

    <section class="product-detail-section" aria-labelledby="product-detail-info">
      <h3 id="product-detail-info">備註</h3>
      <div v-if="hasInfo" class="product-detail-note" v-html="sanitizeHtml(product.info)"></div>
      <p v-else class="product-detail-empty">沒有備註</p>
    </section>

    <template #actions>
      <slot name="actions" />
    </template>
  </DetailDrawer>
</template>

<style scoped>
.product-detail-images {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}

.product-detail-images.is-single {
  grid-template-columns: minmax(0, 1fr);
}

.product-detail-images img {
  display: block;
  width: 100%;
  max-width: 100%;
  aspect-ratio: 1 / 1;
  border: 1px solid #eaded2;
  border-radius: 12px;
  background: #e8eee9;
  object-fit: cover;
}

.product-detail-images.is-single img {
  aspect-ratio: 4 / 3;
}

.product-detail-badges {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.product-detail-badge {
  display: inline-flex;
  min-height: 28px;
  align-items: center;
  border: 1px solid #bfd8cb;
  border-radius: 999px;
  background: #f0faf4;
  color: #22614c;
  font-size: 0.84rem;
  font-weight: 850;
  padding: 3px 12px;
}

.product-detail-badge.is-out {
  border-color: #f0c3c8;
  background: #fff1f2;
  color: #9d3e46;
}

.product-detail-badge--kind {
  border-color: #e6d6c2;
  background: #fff8ef;
  color: #8a5a22;
}

.product-detail-section {
  display: grid;
  gap: 8px;
}

.product-detail-section h3 {
  margin: 0;
  color: #1f6154;
  font-size: 0.82rem;
  font-weight: 900;
  letter-spacing: 0.06em;
}

.product-detail-list {
  display: grid;
  margin: 0;
  border: 1px solid #f0e7df;
  border-radius: 12px;
  background: #fffdf9;
}

.product-detail-list > div {
  display: grid;
  grid-template-columns: 8em minmax(0, 1fr);
  gap: 12px;
  padding: 10px 14px;
}

.product-detail-list > div + div {
  border-top: 1px solid #f4ede6;
}

.product-detail-list dt {
  color: #6b6058;
  font-size: 0.86rem;
  font-weight: 700;
}

.product-detail-list dd {
  min-width: 0;
  margin: 0;
  color: #13201c;
  font-size: 0.92rem;
  font-variant-numeric: tabular-nums;
  font-weight: 750;
  overflow-wrap: anywhere;
}

.product-detail-note {
  border: 1px solid #f0e7df;
  border-radius: 12px;
  background: #fffdf9;
  color: #384942;
  font-size: 0.92rem;
  line-height: 1.7;
  overflow-wrap: anywhere;
  padding: 12px 14px;
}

.product-detail-note :deep(p),
.product-detail-note :deep(div) {
  margin: 0 0 8px;
}

.product-detail-note :deep(ul),
.product-detail-note :deep(ol) {
  margin: 6px 0;
  padding-left: 22px;
}

.product-detail-empty {
  margin: 0;
  color: #8a8f8c;
  font-size: 0.9rem;
}
</style>
