<script setup lang="ts">
import { ref } from 'vue'
import { HxPageHeader, HxInput, HxField, HxMessage, useFormGuard } from '@hx/ui'
import { HxEditableTable, type HxColumn, type HxRowError } from '@hx/ui/grid'
const form=ref({title:'样品领用单',rows:[{id:1,name:'连接器',qty:3},{id:2,name:'底座',qty:2}]})
type Line=typeof form.value.rows[number]
const table=ref<{validate:()=>HxRowError[];locate:(issue:HxRowError)=>void;markClean:()=>void}>()
const {save,saving,dirty,error}=useFormGuard(form)
let next=3
const create=(row?:Line)=>({id:next++,name:row?.name ?? '',qty:row?.qty ?? 1})
const columns:HxColumn<Line>[]=[
  {field:'name',headerName:'物品',editable:true,flex:1,minWidth:160},
  {field:'qty',headerName:'数量',editable:true,cellDataType:'number',width:130},
]
function validate(row:Line) {
  const errors:Record<string,string>={}
  if (!row.name.trim()) errors.name='请填写物品'
  if (!Number.isInteger(row.qty) || row.qty<=0) errors.qty='请输入正整数'
  return errors
}
async function submit() {
  if (!form.value.title.trim() || !form.value.rows.length) return HxMessage.warning('请填写标题并至少保留一行')
  const issue=table.value?.validate()[0]
  if (issue) return table.value?.locate(issue)
  if (await save(async snapshot=>snapshot.rows.length>0)) {
    table.value?.markClean()
    HxMessage.success('已保存主表和明细')
  }
}
</script>
<template>
  <section class="hx-page">
    <HxPageHeader title="编辑领用单" :subtitle="dirty?'有未保存的修改':'已保存'">
      <el-button type="primary" :loading="saving" @click="submit">保存整单</el-button>
    </HxPageHeader>
    <HxField label="标题" required><HxInput v-model="form.title" /></HxField>
    <HxEditableTable ref="table" v-model="form.rows" :columns="columns" :create-row="create" :readonly="saving"
      :validate-row="validate" :summary="list=>({name:'合计',qty:list.reduce((n,r)=>n+r.qty,0)})" height="240px" />
    <span v-if="error" role="alert">{{ error }}</span>
  </section>
</template>
