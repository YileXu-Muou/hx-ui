<script setup lang="ts">
import { computed } from 'vue'

const props = withDefaults(defineProps<{
  colsTestId?: string
  filtersTestId?: string
  showCols?: boolean
  showDefaultFilter?: boolean
  showRefresh?: boolean
  visibleCols?: number
  totalCols?: number
  defaultFilterCount?: number
  loading?: boolean
}>(), {
  colsTestId: '',
  filtersTestId: '',
  showCols: true,
  showDefaultFilter: false,
  showRefresh: true,
  visibleCols: 0,
  totalCols: 0,
  defaultFilterCount: 0,
  loading: false,
})

const emit = defineEmits<{
  (e: 'open-cols'): void
  (e: 'open-filters'): void
  (e: 'refresh'): void
}>()

const showColsBadge = computed(() =>
  props.totalCols > 0 && props.visibleCols < props.totalCols,
)

const shouldShowDefaultFilter = computed(() =>
  props.showDefaultFilter || props.defaultFilterCount > 0,
)
</script>

<template>
  <div class="ys-toolbar-tools">
    <button
      v-if="shouldShowDefaultFilter"
      type="button"
      class="ys-tool-btn"
      :data-testid="filtersTestId || undefined"
      title="配置或管理当前表格的默认筛选与默认排序（按人记住）"
      @click="emit('open-filters')"
    >
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M3 5h18l-7 8v5l-4 2v-7L3 5z" />
      </svg>
      <span>默认筛选</span>
      <span v-if="defaultFilterCount > 0" class="ys-tool-badge">{{ defaultFilterCount }}</span>
    </button>
    <button
      v-if="showCols"
      type="button"
      class="ys-tool-btn"
      :data-testid="colsTestId || undefined"
      title="调整展示列、顺序、固定、行高密度与默认筛选（按人记住）"
      @click="emit('open-cols')"
    >
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <rect x="3" y="4" width="18" height="16" rx="2" />
        <path d="M9 4v16M15 4v16" />
      </svg>
      <span>列设置</span>
      <span v-if="showColsBadge" class="ys-tool-badge">{{ visibleCols }}/{{ totalCols }}</span>
    </button>
    <button
      v-if="showRefresh"
      type="button"
      class="ys-tool-btn"
      :disabled="loading"
      :title="loading ? '正在刷新…' : '刷新列表'"
      @click="emit('refresh')"
    >
      <svg
        width="14"
        height="14"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="1.8"
        stroke-linecap="round"
        stroke-linejoin="round"
        :class="{ 'is-spinning': loading }"
        aria-hidden="true"
      >
        <path d="M21 12a9 9 0 1 1-2.64-6.36L21 8" />
        <path d="M21 3v5h-5" />
      </svg>
      <span>刷新</span>
    </button>
  </div>
</template>
