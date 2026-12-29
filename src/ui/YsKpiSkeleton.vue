<script setup lang="ts">
withDefaults(defineProps<{ count?: number }>(), { count: 4 })
</script>

<template>
  <div class="ys-kpi-bar" :style="{ '--hx-count': Math.max(count, 1) }" :class="'cols-' + count" aria-busy="true" aria-label="正在加载统计">
    <div v-for="n in count" :key="n" class="ys-kpi-cell ys-kpi-skel-item">
      <span class="ys-skel" style="width: 45%; height: 14px" />
      <span class="ys-skel" style="width: 68%; height: 26px" />
    </div>
  </div>
</template>
