<script setup lang="ts">
import { ref } from 'vue'
import { HxLoadError, HxButton } from '@hx/ui'
const failed=ref(true),panel=ref(false),loading=ref(false)
async function retry() {
  if (loading.value) return
  loading.value=true
  await new Promise(resolve=>setTimeout(resolve,600))
  failed.value=loading.value=false
}
</script>
<template>
  <el-checkbox v-model="panel">整页提示</el-checkbox>
  <HxLoadError v-if="failed" :panel="panel" :loading="loading" message="列表加载失败" variant="offline"
    hint="请检查网络连接" @retry="retry" />
  <HxButton v-else @click="failed=true">再次模拟失败</HxButton>
</template>
