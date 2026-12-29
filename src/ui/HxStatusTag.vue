<script setup lang="ts">
defineProps<{ tone?: 'ok' | 'info' | 'warn' | 'danger' | 'muted' }>()
</script>
<template>
  <span class="hx-cell-pill" :class="tone || 'muted'"><slot /></span>
</template>
