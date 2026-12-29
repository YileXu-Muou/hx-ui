<script setup lang="ts">
import { ref } from 'vue'
import { HxPageHeader, HxImport, HxMessage, type HxImportField, type HxImportRecord } from '@hx/ui'
import { HxGrid, hxMoneyCell, type HxColumn } from '@hx/ui/grid'
const fields:HxImportField[]=[
  {key:'name',label:'名称',required:true,aliases:['商品名称']},
  {key:'amount',label:'金额',type:'number',required:true,validate:v=>Number(v)<0?'金额不能为负数':undefined},
]
const columns:HxColumn[]=[{field:'name',headerName:'名称',flex:1},{field:'amount',headerName:'金额',cellRenderer:hxMoneyCell()}]
const grid=ref<InstanceType<typeof HxGrid>>()
const rows=ref<HxImportRecord[]>([{name:'传感器',amount:300},{name:'控制器',amount:500}])
const loaded=ref(false)
async function submit(records:HxImportRecord[]) {
  if (new Set(records.map(r=>r.name)).size!==records.length) throw Error('名称重复，请核对原文件')
  rows.value=records
  loaded.value=true
  HxMessage.success('已导入 '+records.length+' 行')
}
</script>
<template>
  <section class="hx-page">
    <HxPageHeader title="批量导入" :subtitle="loaded?'本次导入 '+rows.length+' 行':'示例数据'">
      <HxImport :fields="fields" :submit="submit" />
    </HxPageHeader>
    <div><el-button link type="primary" @click="grid?.getApi()?.exportDataAsExcel()">下载当前页 Excel</el-button></div>
    <HxGrid ref="grid" :column-defs="columns" :row-data="rows" height="240px" />
  </section>
</template>
