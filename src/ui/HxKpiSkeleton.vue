<script setup lang="ts">
withDefaults(defineProps<{ count?: number }>(), { count: 4 })
</script>

<template>
  <div class="hx-kpi-bar" :style="{ '--hx-count': Math.max(count, 1) }" :class="'cols-' + count" aria-busy="true" aria-label="正在加载统计">
    <div v-for="n in count" :key="n" class="hx-kpi-cell hx-kpi-skel-item">
      <span class="hx-skel" style="width: 45%; height: 14px" />
      <span class="hx-skel" style="width: 68%; height: 26px" />
    </div>
  </div>
</template>
