<script setup lang="ts">
import HxKpiSkeleton from './HxKpiSkeleton.vue'
export interface KpiItem { label: string; value: string | number; tone?: 'blue' | 'ok' | 'danger'; note?: string }
defineProps<{ items: KpiItem[]; loading?: boolean }>()
</script>
<template>
  <component :is="loading ? HxKpiSkeleton : 'div'" :count="loading ? items.length : undefined"
    class="hx-kpi-bar" :style="{ '--hx-count': items.length || 1 }">
    <div v-for="item in items" :key="item.label" class="hx-kpi-cell">
      <span class="hx-kpi-label">{{ item.label }}</span>
      <div class="hx-kpi-value" :class="item.tone && 'tone-'+item.tone">{{ item.value }}</div>
      <div v-if="item.note" class="hx-kpi-foot">{{ item.note }}</div>
    </div>
  </component>
</template>
