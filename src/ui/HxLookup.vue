<script setup lang="ts">
import { computed, ref, shallowRef, watch } from 'vue'
import HxLoading from './HxLoading.vue'
import HxSkeleton from './HxSkeleton.vue'
import HxGrid from '../HxGrid.vue'
import type { HxColumn, HxGridApi, HxGridOptions } from '../gridModel'
import { usePaged, type HxPageRequest } from './paged'

type Row = Record<string,any>
const props = withDefaults(defineProps<{
  title?: string
  columns: HxColumn[]
  request: HxPageRequest<Row>
  rowKey?: string
  labelKey?: string
  multiple?: boolean
  disabled?: boolean
  pageSize?: number
}>(), { title:'选择数据', rowKey:'id', labelKey:'name', pageSize:10 })
const model = defineModel<Row | Row[] | null>()
const emit = defineEmits<{change:[value:typeof model.value]}>()
const open = ref(false), text = ref('')
const applied = computed(()=>Array.isArray(model.value) ? model.value : model.value ? [model.value] : [])
const draft = shallowRef<Row[]>([])
const id = (row:Row) => String(row[props.rowKey])
const label = (row:Row) => String(row[props.labelKey] ?? id(row))
const {rows, total, page, loading, error, load, cancel} = usePaged<Row>(
  params=>props.request(params), ()=>props.pageSize, row=>row[props.rowKey])
const columns = computed(()=>props.columns.map(col=>({...col, sortable:false,filter:false,editable:false})))
const options: HxGridOptions = {
  getRowId:({data})=>id(data),
  canEdit:()=>false,
  rowSelection: props.multiple ? 'multiple' : 'single',
  onRowClicked: ({data,node})=>{
    if (!props.multiple) {
      draft.value=[data]
      node.setSelected(true)
    }
  },
}
let api:HxGridApi | undefined
let syncing = false
function ready(event:{api:HxGridApi}) {
  api=event.api
  syncing=true
  try {
    const selected = new Set(draft.value.map(id))
    for (const row of rows.value) if (selected.has(id(row))) api.getRowNode(id(row))?.setSelected(true)
  } finally { syncing=false }
}
function select(list:Row[]) {
  if (syncing || !props.multiple || loading.value) return
  const current = new Set(rows.value.map(id))
  draft.value = [...draft.value.filter(r=>!current.has(id(r))), ...list]
}
function remove(row:Row) {
  draft.value = draft.value.filter(r=>id(r)!==id(row))
  if (!api?.isDestroyed()) api?.getRowNode(id(row))?.setSelected(false)
}
function edit() {
  draft.value = applied.value.slice()
  text.value = ''
  open.value = true
  load(1,'')
}
function confirm() {
  model.value = props.multiple ? draft.value.slice() : draft.value[0] ?? null
  emit('change',props.multiple ? draft.value.slice() : draft.value[0] ?? null)
  open.value=false
}
watch(open,v=>{ if (!v) { cancel(); api=undefined } })
</script>
<template>
  <div class="hx-lookup">
    <el-button :disabled="disabled" @click="edit">{{ title }}</el-button>
    <span v-if="applied.length" class="hx-lookup-label" :title="applied.map(label).join('、')">{{ applied.map(label).join('、') }}</span>
    <el-dialog v-model="open" :title="title" width="min(820px,94vw)" top="6vh" append-to-body destroy-on-close>
      <el-input v-model="text" placeholder="输入关键词搜索" clearable @input="load(1,$event,250)" @keydown.enter.prevent="load(1,text)" />
      <div v-if="error" class="hx-control-line" role="alert">{{ error }} <el-button link @click="load(page)">重试</el-button></div>
      <HxGrid v-else-if="!loading" :column-defs="columns" :grid-options="options" :row-data="rows" :selectable="multiple"
        server-pagination :page="page" :page-size="pageSize" :page-sizes="[pageSize]" :total="total"
        height="min(360px,44vh)" @page-change="load($event.page)" @grid-ready="ready" @selection-change="select"
        @row-double-clicked="row=>{ if (!multiple) { draft=[row]; confirm() } }" />
      <HxLoading v-else mode="overlay" label="正在查询" style="height:calc(min(360px,44vh) + 48px)">
        <template #skeleton><HxSkeleton variant="table" :columns="columns.length" :rows="7" /></template>
      </HxLoading>
      <div class="hx-control-line hx-lookup-draft">
        <span>已选 {{ draft.length }} 项</span>
        <el-tag v-for="row in draft" :key="id(row)" closable @close="remove(row)">{{ label(row) }}</el-tag>
      </div>
      <template #footer>
        <el-button @click="open=false">取消</el-button>
        <el-button type="primary" :disabled="disabled || loading" @click="confirm">确认选择</el-button>
      </template>
    </el-dialog>
  </div>
</template>
