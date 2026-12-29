<script setup lang="ts">
import { ref } from 'vue'
import { YsBatchBar, YsButton } from '@hx/ui'
const count = ref(3)
</script>

<template>
  <YsBatchBar :count="count" @clear="count = 0">
    <template #toolbar><YsButton @click="count = 3">勾选三项</YsButton></template>
    <YsButton size="small" @click="count = 0">标记完成</YsButton>
  </YsBatchBar>
</template>
