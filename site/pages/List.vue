<script setup lang="ts">
import { computed, nextTick, ref } from 'vue'
import { HxPageHeader, HxBatchBar, HxTableTools, HxSearchBar, HxAdvancedFilter, HxDetailDrawer, HxKvGrid,
  HxLoadError, HxProgress, HxMessage, createFilterPredicate, useListQuery, useSelection, fmtMoney,
  type HxFilter, type HxSearchField, type HxValue, type HxSelectionTarget } from '@hx/ui'
import { HxGrid, hxLinkCell, hxMoneyCell, type HxColumn, type GridQueryPayload } from '@hx/ui/grid'

const data=Array.from({length:26},(_,id)=>({id,name:['支架','灯罩','垫片'][id%3]+' '+(id+1),
  amount:(id+1)*83.5,state:id===0?'已锁定':'待处理'}))
type Row=typeof data[number]
type Filters={search:Record<string,HxValue|undefined>; advanced:HxFilter}
type Scope={filters:Filters;grid:GridQueryPayload}
const fields:HxSearchField[]=[{key:'name',label:'名称'},{key:'amount',label:'金额',type:'number'}]
const defaults=():Filters=>({search:{},advanced:{logic:'and',rules:[]}})
const draft=ref(defaults())
function matches({filters,grid}:Scope) {
  const check=createFilterPredicate(filters.advanced,fields)
  const list=data.filter(row=>row.name.includes(String(filters.search.name ?? '')) && check(row) &&
    Object.entries(grid.filterModel).every(([k,v])=>v.values.includes(String(row[k as keyof Row]))))
  const by=grid.sortBy as keyof Row
  if (by) list.sort((a,b)=>String(a[by]).localeCompare(String(b[by]),'zh',{numeric:true})*(grid.sortDir==='desc'?-1:1))
  return list
}
const {state,rows,total,loading,refreshing,error,retry,refresh,search,paginate,remember}=useListQuery({
  initial:defaults(),pageSize:5,
  async request(query) {
    const list=matches(query)
    return {rows:list.slice((query.page-1)*query.pageSize,query.page*query.pageSize).map(row=>({...row})),total:list.length}
  },
})
const grid=ref<InstanceType<typeof HxGrid>>()
const detail=ref<Row>(), open=ref(false)
function show(row:Row) {
  remember(grid.value?.getScrollTop())
  detail.value=row
  open.value=true
}
async function close() {
  open.value=false
  await nextTick()
  grid.value?.scrollTo(state.value.scrollTop)
}
const columns:HxColumn[]=[
  {field:'name',headerName:'名称',minWidth:160,flex:1,cellRenderer:hxLinkCell(r=>r.name,show)},
  {field:'amount',headerName:'金额',align:'right',cellRenderer:hxMoneyCell()},
  {field:'state',headerName:'状态'},
]
const canSelect=(row:Row)=>row.state!=='已锁定'
const selection=useSelection<Row,Scope>(row=>row.id,canSelect)
const {binding,count,target,failures,busy,run,clear}=selection
const scope=computed(()=>({filters:state.value.filters,grid:state.value.grid}))
const available=computed(()=>matches(scope.value).filter(canSelect))
function find(query?:GridQueryPayload) {
  clear()
  return search(draft.value,query)
}
const pageFilters={
  getValues:()=>draft.value,
  resetValues:()=>{draft.value=defaults()},
  applyValues:(saved:Record<string,any>,{reload}:{reload:boolean})=>{
    draft.value={...defaults(),...saved}
    if (reload) void find()
  },
}
const fail=ref(false)
async function complete(input:HxSelectionTarget<Scope>) {
  const list=input.mode==='ids' ? data.filter(r=>input.ids.includes(r.id))
    : matches(input.query).filter(r=>!input.excluded.includes(r.id))
  const failed=fail.value ? list.filter(canSelect).slice(0,1) : []
  fail.value=false
  for (const row of list) if (canSelect(row) && !failed.includes(row)) row.state='已完成'
  return failed.map(r=>({id:r.id,message:r.name+' 未处理'}))
}
async function apply(retryFailed=false) {
  if (await run(complete,retryFailed)) HxMessage.success('已处理')
  await refresh(true)
}
void refresh()
</script>
<template>
  <section class="hx-page">
    <HxPageHeader title="处理清单" :subtitle="'共 '+total+' 条'" />
    <HxSearchBar v-model="draft.search" :fields="fields.slice(0,1)" @search="find()">
      <template #actions><HxAdvancedFilter v-model="draft.advanced" :fields="fields" @apply="find()" /></template>
    </HxSearchBar>
    <HxBatchBar :count="count" @clear="clear">
      <template #toolbar>
        <el-button link :disabled="!available.length" @click="selection.all(scope,available.length)">选中全部匹配项</el-button>
        <HxTableTools :loading="refreshing" @refresh="refresh(true)" @open-cols="grid?.openColumnSettings()" />
      </template>
      <el-button v-if="target.mode==='ids'" link @click="selection.all(scope,available.length)">选中全部匹配项</el-button>
      <el-checkbox v-model="fail">模拟部分失败</el-checkbox>
      <el-button size="small" type="primary" :disabled="busy || !!failures.length" @click="apply()">标记完成</el-button>
    </HxBatchBar>
    <div v-if="count" class="hx-control-line">
      <span v-if="target.mode==='all'">全部可选记录，已排除 {{ target.excluded.length }} 条</span>
      <el-tag v-for="row in selection.rows.value" :key="row.id" closable @close="selection.remove(row)">{{ row.name }}</el-tag>
    </div>
    <HxProgress v-if="busy || failures.length" :status="busy?'active':'error'" retryable
      :label="busy?'处理中':failures.map(f=>f.message).join('，')" @retry="apply(true)" />
    <HxLoadError v-if="error" :message="error" @retry="retry" />
    <HxGrid ref="grid" views save-view-filters storage-key="demo.v5.list" :page-filters="pageFilters"
      :column-defs="columns" :selection="binding" :row-data="rows" :loading="loading" server-pagination
      :page="state.page" :page-size="state.pageSize" :page-sizes="[5,10,20]" :total="total"
      height="282px" @page-change="paginate" @query-change="find" />
    <HxDetailDrawer v-if="detail" :model-value="open" :title="detail.name" @update:model-value="close">
      <HxKvGrid :items="[{label:'金额',value:fmtMoney(detail.amount)},{label:'状态',value:detail.state}]" />
    </HxDetailDrawer>
  </section>
</template>
