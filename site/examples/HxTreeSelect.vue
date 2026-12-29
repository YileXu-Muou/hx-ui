<script setup lang="ts">
import { ref } from 'vue'
import { HxTreeSelect, type HxLoadChildren } from '@hx/ui'
const selected=ref<string>()
const data=[{id:'a',label:'原材料'},{id:'b',label:'包装材料'}]
const load:HxLoadChildren=async node=>{
  const items=node.id==='a' ? ['铝材','板材'] : ['纸箱','胶带']
  return items.map(label=>({id:label,label,isLeaf:true}))
}
</script>
<template>
  <HxTreeSelect v-model="selected" :data="data" :load-children="load" placeholder="展开分类选择材料" />
</template>
