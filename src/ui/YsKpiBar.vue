<script setup lang="ts">
import YsKpiSkeleton from './YsKpiSkeleton.vue'
export interface KpiItem { label: string; value: string | number; tone?: 'blue' | 'ok' | 'danger'; note?: string }
defineProps<{ items: KpiItem[]; loading?: boolean }>()
</script>
<template>
  <component :is="loading ? YsKpiSkeleton : 'div'" :count="loading ? items.length : undefined"
    class="ys-kpi-bar" :style="{ '--hx-count': items.length || 1 }">
    <div v-for="item in items" :key="item.label" class="ys-kpi-cell">
      <span class="ys-kpi-label">{{ item.label }}</span>
      <div class="ys-kpi-value" :class="item.tone && 'tone-'+item.tone">{{ item.value }}</div>
      <div v-if="item.note" class="ys-kpi-foot">{{ item.note }}</div>
    </div>
  </component>
</template>
