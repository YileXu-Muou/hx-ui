<script setup lang="ts">
import { ref } from 'vue'
import { HxSearchBar, type HxSearchField, type HxValue } from '@hx/ui'
const fields:HxSearchField[] = [
  {key:'name',label:'名称',placeholder:'输入名称，按回车查询'},
  {key:'state',label:'状态',type:'select',options:[{value:'待处理',label:'待处理'},{value:'已完成',label:'已完成'}]},
  {key:'date',label:'登记日期',type:'date'},
  {key:'min',label:'最低金额',type:'number'},
]
const query = ref<Record<string,HxValue>>({})
const result = ref('全部记录')
function search(values:Record<string,HxValue|undefined>) {
  result.value = fields.filter(f=>values[f.key]!=null && values[f.key]!=='')
    .map(f=>f.label+'：'+values[f.key]).join(' · ') || '全部记录'
}
</script>
<template>
  <HxSearchBar v-model="query" :fields="fields" :visible-count="2" @search="search"
    :quick="[{label:'待处理',values:{state:'待处理'}},{label:'已完成',values:{state:'已完成'}}]" />
  <p role="status">{{ result }}</p>
</template>
