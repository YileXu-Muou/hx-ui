<script setup lang="ts">
import { ref } from 'vue'
import { HxBatchBar, HxButton } from '@hx/ui'
const count = ref(3)
</script>

<template>
  <HxBatchBar :count="count" @clear="count = 0">
    <template #toolbar><HxButton @click="count = 3">勾选三项</HxButton></template>
    <HxButton size="small" @click="count = 0">标记完成</HxButton>
  </HxBatchBar>
</template>
