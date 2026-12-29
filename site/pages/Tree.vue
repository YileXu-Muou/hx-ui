<script setup lang="ts">
import { computed, ref } from 'vue'
import { HxPageHeader, HxInput, HxTreePanel, type HxKey } from '@hx/ui'
import { HxGrid, type HxColumn } from '@hx/ui/grid'
const tree=[
  {id:'a',label:'设备',children:[{id:'a1',label:'采集设备'},{id:'a2',label:'输出设备'}]},
  {id:'b',label:'耗材',children:[{id:'b1',label:'纸张'},{id:'b2',label:'墨水'}]},
]
const data=[['a1','扫描仪'],['a1','摄像头'],['a2','打印机'],['b1','标签纸'],['b2','黑色墨水']].map(([group,name],id)=>({group,name,id}))
const key=ref<HxKey|null>(null), text=ref('')
const rows=computed(()=>data.filter(r=>r.group.startsWith(String(key.value ?? '')) && r.name.includes(text.value.trim())))
const columns:HxColumn[]=[{field:'group',headerName:'分类编号',width:110},{field:'name',headerName:'物品',flex:1}]
</script>
<template>
  <section class="hx-page">
    <HxPageHeader title="物品目录" :subtitle="'匹配 '+rows.length+' 项'">
      <HxInput v-model="text" clearable placeholder="搜索物品" style="width:160px" />
    </HxPageHeader>
    <HxTreePanel v-model="key" :data="tree" default-expand-all>
      <HxGrid :column-defs="columns" :row-data="rows" :pagination="false" height="300px" />
    </HxTreePanel>
  </section>
</template>
