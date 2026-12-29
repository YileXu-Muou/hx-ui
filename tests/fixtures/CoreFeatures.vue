<script setup lang="ts">
import { ref } from 'vue'
import {
  HxRemoteSelect, HxImport, type HxPageRequest, type HxRemoteOption,
  type HxKey, type HxImportRecord, type HxImportField,
} from '@hx/ui'
import { HxLookup } from '@hx/ui/grid'
const key=ref<HxKey|null>(null)
const selected=ref<Record<string,any>|null>(null)
let calls=0
const remote:HxPageRequest<HxRemoteOption>=async()=>{
  if (!calls++) throw new Error('请重试查询')
  return {rows:[{value:0,label:'零号'}],total:1}
}
const request=async()=>({rows:[{id:0,name:'零号'},{id:1,name:'一号'}],total:2})
const fields:HxImportField[]=[{key:'name',label:'名称',required:true}]
const count=ref(0)
async function submit(rows:HxImportRecord[]) {
  if (rows.length!==1 || rows[0].name!=='测试') throw new Error('数据不匹配')
  if (!count.value++) return false
}
</script>
<template>
  <main id="features">
    <HxRemoteSelect v-model="key" :request="remote" />
    <HxLookup v-model="selected" :columns="[{field:'name',headerName:'名称'}]" :request="request" />
    <HxImport :fields="fields" :submit="submit" />
    <output>{{ key }}|{{ selected?.id }}|{{ count }}</output>
  </main>
</template>
