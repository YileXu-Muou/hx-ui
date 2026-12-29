<script setup lang="ts">
import { ref } from 'vue'
import { YsLoadError, YsButton } from '@hx/ui'
const failed = ref(true)
</script>

<template>
  <YsLoadError v-if="failed" message="列表加载失败" @retry="failed = false" />
  <YsButton v-else @click="failed = true">再次模拟失败</YsButton>
</template>
