<script setup lang="ts">
import { ref } from 'vue'
import { HxPageHeader, HxFormDrawer, HxMessage, type HxPageRequest } from '@hx/ui'
import { HxLookup, HxGrid, type HxColumn } from '@hx/ui/grid'
const data=['石墨','天青','松柏','珊瑚','琥珀','杏仁'].map((name,id)=>({id,name,code:'C-10'+id}))
type Row=typeof data[number]
const chosen=ref<Row[]>(data.slice(0,1)), draft=ref<Row[]>([]), open=ref(false)
const request:HxPageRequest<Row>=async ({keyword,page,pageSize})=>{
  const all=data.filter(row=>(row.code+row.name).includes(keyword))
  return {rows:all.slice((page-1)*pageSize,page*pageSize),total:all.length}
}
const columns:HxColumn[]=[{field:'code',headerName:'色号',width:135},{field:'name',headerName:'颜色',flex:1}]
function save() {
  chosen.value=draft.value.slice()
  open.value=false
  HxMessage.success('色卡已更新')
}
</script>
<template>
  <section class="hx-page">
    <HxPageHeader title="样品色卡" :subtitle="chosen.length+' 个颜色'">
      <el-button type="primary" @click="draft=chosen.slice(); open=true">调整色卡</el-button>
    </HxPageHeader>
    <HxGrid :column-defs="columns" :row-data="chosen" height="250px" :pagination="false" />
    <HxFormDrawer v-model="open" title="编辑色卡" mode="edit" @submit="save">
      <HxLookup v-model="draft" multiple title="选择颜色" :request="request" :columns="columns" :page-size="3" />
      <div class="hx-control-line" style="margin-top:18px">
        <el-tag v-for="item in draft" :key="item.id" closable @close="draft=draft.filter(r=>r.id!==item.id)">{{ item.code }} · {{ item.name }}</el-tag>
      </div>
    </HxFormDrawer>
  </section>
</template>
