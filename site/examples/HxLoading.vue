<script setup lang="ts">
import { ref, onUnmounted } from 'vue'
import { HxLoading, HxSkeleton, HxButton } from '@hx/ui'
const loading=ref(false)
let timer:ReturnType<typeof setTimeout>
function refresh() {
  loading.value=true
  timer=setTimeout(()=>{loading.value=false},2400)
}
onUnmounted(()=>clearTimeout(timer))
</script>
<template>
  <div style="display:flex;align-items:center;gap:16px;flex-wrap:wrap">
    <HxLoading :slow-after="0"/><HxLoading dots label="正在回复" :slow-after="0"/>
    <HxButton :loading="loading" @click="refresh">刷新数据</HxButton>
  </div>
  <HxLoading mode="overlay" :loading="loading" :slow-after="1500" label="正在刷新">
    <div style="padding:20px 0">今天共收到 12 条申请，其中 3 条待处理。</div>
    <template #skeleton><HxSkeleton :rows="2"/></template>
  </HxLoading>
</template>
