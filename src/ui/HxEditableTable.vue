<script setup lang="ts" generic="Row extends Record<string,any>">
import { computed, nextTick, ref, shallowRef, watch, type Ref } from 'vue'
import HxGrid from '../HxGrid.vue'
import type { HxColumn, HxGridApi, HxGridOptions, HxRowError } from '../gridModel'
import { useFormGuard } from './useFormGuard'

const props = withDefaults(defineProps<{
  modelValue: Row[]
  columns: HxColumn<Row>[]
  rowKey?: string
  createRow: (source?:Row)=>Row
  validateRow?: (row:Row,index:number,rows:Row[])=>Record<string,string> | undefined
  summary?: (rows:Row[])=>Partial<Row>
  save?: (rows:Row[])=>Promise<unknown>
  readonly?: boolean
  height?: string
  storageKey?: string
}>(), {rowKey:'id',height:'340px'})
const emit = defineEmits<{
  'update:modelValue':[rows:Row[]]
  saved:[rows:Row[]]
  invalid:[errors:HxRowError[]]
}>()
const clone=<T,>(data:T):T=>JSON.parse(JSON.stringify(data))
const rows = ref(clone(props.modelValue)) as Ref<Row[]>
const api = shallowRef<HxGridApi>()
const selected = shallowRef<Row[]>([])
const notice=ref(''), checked=ref(false)
const { dirty, error, saving, save:write, restore, markClean, beforeClose } = useFormGuard(rows,{
  beforeUnload:!!props.save,
})
const locked=computed(()=>props.readonly || saving.value)
const key=(r:Row)=>String(r[props.rowKey])
const totals=computed(()=>props.summary ? [props.summary(rows.value)] : [])
const errors=computed(()=>{
  const list:HxRowError[]=[]
  const ids=new Set<string>()
  rows.value.forEach((row,index)=>{
    const id=key(row)
    if (row[props.rowKey]==null || !id || ids.has(id)) list.push({row:index+1,field:props.rowKey,message:'行标识为空或重复'})
    ids.add(id)
    for (const [field,message] of Object.entries(props.validateRow?.(row,index,rows.value) ?? {})) {
      if (message) list.push({row:index+1,field,message})
    }
  })
  return list
})
// Keep the grid's row identities stable across v-model echoes for undo and redo.
let lastOutput=''
function publish() {
  notice.value=''
  error.value=''
  lastOutput=JSON.stringify(rows.value)
  emit('update:modelValue',JSON.parse(lastOutput))
}
watch(()=>props.modelValue, input=>{
  if (lastOutput && JSON.stringify(input)===lastOutput) {
    lastOutput=''
    return
  }
  lastOutput=''
  api.value?.stopEditing(true)
  api.value?.deselectAll()
  rows.value=clone(input)
  checked.value=false
  notice.value=''
  markClean()
}, {deep:true})
const options:HxGridOptions = {
  undoRedoCellEditing:true,
  defaultColDef:{sortable:false,filter:false},
  canEdit:()=>!locked.value,
  getRowId:({data})=>key(data),
  get pinnedBottomRowData() { return totals.value },
  onCellsChanged:publish,
  onNotice:message=>{notice.value=message},
}
async function add(copy=false) {
  if (locked.value) return
  api.value?.stopEditing()
  const additions=(copy ? selected.value : [undefined]).map(source=>props.createRow(source && clone(source)))
  const ids=new Set(rows.value.map(key))
  for (const row of additions) {
    if (row[props.rowKey]==null || !key(row) || ids.has(key(row))) {
      notice.value='请为新增明细生成唯一行标识'
      return
    }
    ids.add(key(row))
  }
  rows.value.push(...additions)
  publish()
  await nextTick()
  api.value?.ensureIndexVisible(rows.value.length-1)
}
function remove() {
  if (locked.value) return
  api.value?.stopEditing()
  const ids = new Set(selected.value.map(key))
  rows.value=rows.value.filter(r=>!ids.has(key(r)))
  publish()
}
function validate() {
  api.value?.stopEditing()
  checked.value=true
  if (errors.value.length) emit('invalid',errors.value)
  return errors.value
}
function locate(issue:HxRowError) {
  const row=rows.value[issue.row-1]
  if (!row) return
  const index=api.value?.getRowNode(key(row))?.rowIndex
  if (index == null || index < 0) return
  api.value?.ensureIndexVisible(index)
  if (api.value?.getColumn(issue.field)?.isVisible()) api.value.setFocusedCell(index,issue.field)
}
async function beforeExit() {
  api.value?.stopEditing()
  if (!await beforeClose()) return false
  if (JSON.stringify(rows.value)!==JSON.stringify(props.modelValue)) publish()
  checked.value=false
  return true
}
async function save() {
  if (locked.value || !props.save || validate().length || notice.value) return false
  const ok=await write(props.save)
  if (ok) emit('saved',clone(rows.value))
  return ok
}
function reset() {
  if (locked.value) return
  api.value?.stopEditing(true)
  api.value?.deselectAll()
  restore()
  checked.value=false
  publish()
}
defineExpose({getApi:()=>api.value,validate,locate,save,reset,dirty,markClean,beforeClose:beforeExit})
</script>
<template>
  <section class="hx-edit-table">
    <div class="hx-control-line">
      <template v-if="!readonly">
        <el-button type="primary" plain :disabled="locked" @click="add()">新增行</el-button>
        <el-button :disabled="locked || !selected.length" @click="add(true)">复制行</el-button>
        <el-button :disabled="locked || !selected.length" type="danger" plain @click="remove">删除行</el-button>
      </template>
      <span class="hx-table-count">{{ rows.length }} 行{{ dirty ? ' · 未保存' : '' }}</span>
      <template v-if="!readonly">
        <el-button :disabled="locked || !dirty" @click="reset">还原</el-button>
        <el-button v-if="props.save" type="primary" :loading="saving" :disabled="!!notice" @click="save">{{ error ? '重试保存' : '保存明细' }}</el-button>
        <el-button v-else @click="validate">校验明细</el-button>
      </template>
    </div>
    <el-alert v-if="notice" :title="notice" type="error" close-text="知道了" @close="notice=''" />
    <el-alert v-else-if="error" :title="error" type="error" :closable="false" />
    <div v-if="checked && errors.length" class="hx-edit-errors" role="alert">
      <button v-for="(issue,i) in errors" :key="i" type="button" @click="locate(issue)">
        第 {{ issue.row }} 行 · {{ api?.getColumn(issue.field)?.def.headerName || issue.field }}：{{ issue.message }}
      </button>
    </div>
    <HxGrid :column-defs="columns" :row-data="rows" :grid-options="options" :storage-key="storageKey"
      :height="height" :pagination="false" :selectable="!readonly" @grid-ready="api=$event.api" @selection-change="selected=$event" />
  </section>
</template>
