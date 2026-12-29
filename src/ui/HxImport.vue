<script setup lang="ts">
import { computed, ref, shallowRef } from 'vue'
import HxProgress from './HxProgress.vue'
import { readWorkbook, type HxSheet } from './xlsx'
import { matchHeaders, previewImport, type HxImportField, type HxImportRecord, type HxMapping } from './importData'

const props=defineProps<{
  fields:HxImportField[]
  submit?:(rows:HxImportRecord[])=>Promise<unknown>
  disabled?:boolean
}>()
const emit=defineEmits<{confirm:[rows:HxImportRecord[]]}>()
const open=ref(false), busy=ref(false), saving=ref(false), error=ref('')
const book=shallowRef<Awaited<ReturnType<typeof readWorkbook>>>()
const sheet=shallowRef<HxSheet>()
const mapping=ref<HxMapping>({})
const index=ref(0), page=ref(1), invalidOnly=ref(false), name=ref('')
const preview=computed(()=>{
  if (!sheet.value) return {rows:[],error:''}
  try { return {rows:previewImport(sheet.value,props.fields,mapping.value), error:''} }
  catch (e) { return {rows:[],error:(e as Error).message} }
})
const invalid=computed(()=>preview.value.rows.filter(r=>r.errors.length))
const shown=computed(()=>invalidOnly.value ? invalid.value : preview.value.rows)
const visible=computed(()=>shown.value.slice((page.value-1)*10,page.value*10))
function resetPage() {
  page.value=1
  invalidOnly.value=false
  error.value=''
}
function reset() {
  resetPage()
  book.value=sheet.value=undefined
  name.value=''
  mapping.value={}
}
function choose(i:number) {
  resetPage()
  index.value=i
  sheet.value=undefined
  try {
    sheet.value=book.value!.read(i)
    mapping.value=matchHeaders(sheet.value.headers,props.fields)
  } catch(e) { error.value=(e as Error).message }
}
async function pick(event:Event) {
  const input=event.target as HTMLInputElement
  const file=input.files?.[0]
  input.value=''
  if (!file || busy.value || saving.value) return
  reset()
  name.value=file.name
  busy.value=true
  try {
    book.value=await readWorkbook(file)
    choose(0)
  } catch(e) { error.value='无法读取文件，'+(e as Error).message }
  finally { busy.value=false }
}
const blocked=computed(()=>props.disabled || saving.value || busy.value || !preview.value.rows.length || !!invalid.value.length)
async function confirm() {
  if (blocked.value) return
  const rows=preview.value.rows.map(r=>({...r.row}))
  saving.value=true
  error.value=''
  try {
    if (await props.submit?.(rows)===false) throw new Error('导入失败，请重试')
    emit('confirm',rows)
    open.value=false
  } catch(e) { error.value=(e as Error)?.message || '导入失败，请重试' }
  finally { saving.value=false }
}
</script>
<template>
  <div class="hx-import">
    <el-button :disabled="disabled" @click="open=true">导入 Excel</el-button>
    <el-dialog v-model="open" width="min(900px,94vw)" top="5vh" title="导入 Excel" append-to-body destroy-on-close
      :close-on-click-modal="false" :show-close="!saving && !busy" :close-on-press-escape="!saving && !busy" @closed="reset">
      <div class="hx-import-body">
        <div class="hx-control-line">
          <input ref="picker" type="file" hidden accept=".xlsx" @change="pick" />
          <el-button :disabled="saving" :loading="busy" @click="($refs.picker as HTMLInputElement).click()">{{ name ? '重新选择' : '选择文件' }}</el-button>
          <span>{{ name || '仅支持 .xlsx，最大 5 MB，首行为列名' }}</span>
          <el-select v-if="book && book.sheets.length>1" :model-value="index" :disabled="saving" aria-label="工作表"
            style="width:170px" @change="choose">
            <el-option v-for="(s,i) in book.sheets" :key="i" :value="i" :label="s" />
          </el-select>
        </div>
        <HxProgress v-if="busy || saving" :steps="['解析文件','校验数据','提交导入']" :step="busy?1:3" />
        <div v-if="sheet" class="hx-search-fields">
          <div v-for="field in fields" :key="field.key" class="hx-search-field">
            <span>{{ field.label }}{{ field.required ? ' *' : '' }}</span>
            <el-select v-model="mapping[field.key]" clearable :disabled="saving" :aria-label="field.label" placeholder="忽略此字段" @change="resetPage">
              <el-option v-for="(h,i) in sheet.headers" :key="i" :value="i" :label="(i+1)+' · '+(h || '未命名列')" />
            </el-select>
          </div>
        </div>
        <el-alert v-if="error || preview.error" type="error" :closable="false" :title="error || preview.error" />
        <template v-if="preview.rows.length">
          <div class="hx-control-line">
            <strong>预览 {{ preview.rows.length }} 行</strong>
            <span role="status">{{ invalid.length ? '请修正错误后重新选择文件' : '数据校验通过' }}</span>
            <el-checkbox v-model="invalidOnly" @change="page=1">只看错误行 ({{ invalid.length }})</el-checkbox>
          </div>
          <el-table :data="visible" border max-height="300px" empty-text="没有错误行">
            <el-table-column label="行号" prop="line" width="66" />
            <el-table-column v-for="f in fields" :key="f.key" :label="f.label" min-width="120">
              <template #default="{row}">{{ row.row[f.key] ?? row.values[mapping[f.key]!] ?? '—' }}</template>
            </el-table-column>
            <el-table-column label="校验结果" min-width="180">
              <template #default="{row}"><span :class="{'hx-inline-error':row.errors.length}">{{ row.errors.join('；') || '通过' }}</span></template>
            </el-table-column>
          </el-table>
          <el-pagination v-if="shown.length>10" v-model:current-page="page" layout="prev, pager, next" :pager-count="5" :total="shown.length" />
        </template>
      </div>
      <template #footer>
        <el-button :disabled="saving || busy" @click="open=false">取消</el-button>
        <el-button type="primary" :loading="saving" :disabled="blocked" @click="confirm">确认导入</el-button>
      </template>
    </el-dialog>
  </div>
</template>
