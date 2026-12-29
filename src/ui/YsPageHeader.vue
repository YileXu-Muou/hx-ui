<script setup lang="ts">
defineProps<{ title: string; subtitle?: string }>()
</script>
<template>
  <header class="p-head">
    <div class="p-head-left"><h2 class="p-title">{{ title }}</h2><span v-if="subtitle" class="p-sub">{{ subtitle }}</span></div>
    <div class="p-head-actions"><slot /></div>
  </header>
</template>
