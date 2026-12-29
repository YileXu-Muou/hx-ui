<script setup lang="ts">
import { ref } from 'vue'
import { HxLoadError, HxButton } from '@hx/ui'
const failed = ref(true)
</script>

<template>
  <HxLoadError v-if="failed" message="列表加载失败" @retry="failed = false" />
  <HxButton v-else @click="failed = true">再次模拟失败</HxButton>
</template>
