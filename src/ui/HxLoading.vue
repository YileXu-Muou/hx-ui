<script setup lang="ts">
defineProps<{ label?: string; dots?: boolean }>()
</script>
<template>
  <span class="hx-busy" role="status">
    <span v-if="dots" class="hx-dots"><i/><i/><i/></span><span v-else class="hx-spinner"/>
    {{ label || '加载中' }}
  </span>
</template>
<style scoped>
.hx-busy { display:inline-flex; gap:8px; align-items:center; color:var(--t2); font-size:13px }
</style>
