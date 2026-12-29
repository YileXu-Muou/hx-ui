<script setup lang="ts">
import { ref } from 'vue'
import { HxRemoteSelect, type HxPageRequest, type HxRemoteOption, type HxKey } from '@hx/ui'
const selected = ref<HxKey[]>([5])
const options = ['北区仓库','南区仓库','东区仓库','西区仓库','中转中心','备件中心'].map((label,value)=>({label,value}))
const resolve = async (ids:HxKey[])=>options.filter(o=>ids.includes(o.value))
const request:HxPageRequest<HxRemoteOption> = async ({keyword,page,pageSize,signal})=>{
  await new Promise(resolve=>setTimeout(resolve,180))
  signal.throwIfAborted()
  const list = options.filter(o=>o.label.includes(keyword))
  return { rows:list.slice((page-1)*pageSize,page*pageSize), total:list.length }
}
</script>
<template>
  <HxRemoteSelect v-model="selected" multiple placeholder="搜索仓库" :request="request" :resolve="resolve" :page-size="3" />
</template>
