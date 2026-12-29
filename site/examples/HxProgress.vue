<script setup lang="ts">
import { ref } from 'vue'
import { HxProgress } from '@hx/ui'
const percentage=ref(64), stopped=ref(false)
</script>
<template>
  <div style="display:flex;align-items:center;flex-wrap:wrap;gap:20px">
    <div style="flex:1;min-width:190px">
      <HxProgress label="文件上传" :percentage="percentage" :status="percentage===100?'success':'active'"/>
      <input v-model.number="percentage" type="range" aria-label="模拟上传进度" style="width:100%;margin:16px 0">
    </div>
    <HxProgress style="width:94px" type="circle" :percentage="percentage" :status="percentage===100?'success':'active'" label="已上传" />
  </div>
  <HxProgress :steps="['读取文件','检查数据','写入记录']" :step="2"
    :status="stopped?'error':'active'" :label="stopped?'检查已停止':'正在检查数据'"
    cancelable retryable @cancel="stopped=true" @retry="stopped=false"/>
</template>
