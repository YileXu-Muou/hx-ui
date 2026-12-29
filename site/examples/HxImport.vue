<script setup lang="ts">
import { ref } from 'vue'
import { HxImport, type HxImportField, type HxImportRecord } from '@hx/ui'
const rows=ref<HxImportRecord[]>([])
const fields:HxImportField[]=[
  {key:'name',label:'商品名称',aliases:['品名'],required:true},
  {key:'amount',label:'金额',type:'number',required:true,validate:v=>Number(v)<0?'金额不能为负数':undefined},
]
</script>
<template>
  <HxImport :fields="fields" @confirm="rows=$event" />
  <p role="status">{{ rows.length ? '已导入 '+rows.length+' 行' : '可使用高级表格示例导出的 Excel 文件' }}</p>
</template>
