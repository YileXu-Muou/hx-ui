<script setup lang="ts">
import { ref,computed } from 'vue'
import { HxTreePanel, HxKvGrid } from '@hx/ui'
const data=[
  {id:'a',label:'办公设备',children:[{id:'a1',label:'显示器'},{id:'a2',label:'打印机'}]},
  {id:'b',label:'办公耗材',children:[{id:'b1',label:'墨盒'},{id:'b2',label:'打印纸'}]},
]
const key=ref<string|null>(null)
const width=ref(220)
const items=computed(()=>data.flatMap(d=>d.children)
  .filter(n=>!key.value || n.id.startsWith(key.value))
  .map(n=>({label:n.label,value:n.id.toUpperCase()})))
</script>
<template>
  <HxTreePanel v-model="key" v-model:width="width" :data="data" default-expand-all>
    <HxKvGrid :items="items" />
  </HxTreePanel>
</template>
