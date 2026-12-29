<script setup lang="ts">
import { ref } from 'vue'
import type { HxPageRequest } from '@hx/ui'
import { HxLookup, type HxColumn } from '@hx/ui/grid'
const selected = ref<Record<string,any>[]>([])
const data = ['雾蓝色','松石绿','象牙白','深海蓝','云杉绿','浅砂色'].map((name,i)=>({code:'C-10'+i,name}))
const columns:HxColumn[] = [{field:'code',headerName:'编号'},{field:'name',headerName:'色名',flex:1}]
const request:HxPageRequest = async ({keyword,page,pageSize})=>{
  const list = data.filter(d=>(d.code+d.name).includes(keyword))
  return { rows:list.slice((page-1)*pageSize,page*pageSize), total:list.length }
}
</script>
<template>
  <HxLookup v-model="selected" multiple title="选择颜色" :columns="columns" :request="request" row-key="code" :page-size="3" />
</template>
