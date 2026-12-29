<script setup lang="ts">
import { ref } from 'vue'
import { HxEditableTable, type HxColumn } from '@hx/ui/grid'
interface Item { id:number; name:string; qty:number }
const rows=ref<Item[]>([{id:1,name:'铝合金支架',qty:3},{id:2,name:'安装垫片',qty:8}])
let nextId=3
const createRow=(source?:Item)=>({id:nextId++,name:source?.name ?? '',qty:source?.qty ?? 1})
const columns:HxColumn<Item>[]=[
  {field:'name',headerName:'品名',editable:true,flex:1,minWidth:160},
  {field:'qty',headerName:'数量',editable:true,cellDataType:'number',width:140},
]
function validate(row:Item) {
  const errors:Record<string,string>={}
  if (!row.name.trim()) errors.name='请填写品名'
  if (!(row.qty>0)) errors.qty='数量必须大于零'
  return errors
}
const summary=(list:Item[])=>({name:'合计',qty:list.reduce((n,r)=>n+Number(r.qty),0)})
const fail = ref(false), result = ref('')
async function save(list:Item[]) {
  await new Promise(resolve=>setTimeout(resolve,250))
  if (fail.value) { fail.value=false; throw new Error('保存失败，修改已保留') }
  result.value='已保存 '+list.length+' 行'
}
</script>
<template>
  <HxEditableTable v-model="rows" :columns="columns" :create-row="createRow" :validate-row="validate" :summary="summary" :save="save" height="270px" />
  <el-checkbox v-model="fail">模拟下次保存失败</el-checkbox> <span role="status">{{ result }}</span>
</template>
