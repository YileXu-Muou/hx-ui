<script setup lang="ts">
import { computed, ref, shallowRef, watch } from 'vue'
import HxLoading from './HxLoading.vue'
import { usePaged, type HxKey, type HxPageRequest, type HxRemoteOption } from './paged'

const props = withDefaults(defineProps<{
  request: HxPageRequest<HxRemoteOption>
  resolve?: (keys: HxKey[], signal: AbortSignal) => Promise<HxRemoteOption[]>
  pageSize?: number
  debounce?: number
  multiple?: boolean
  disabled?: boolean
  placeholder?: string
}>(), { pageSize:20, debounce:250, placeholder:'输入关键词搜索' })
const model = defineModel<HxKey | HxKey[] | null>()
const emit = defineEmits<{change:[value:typeof model.value]}>()
const open = ref(false)
const { rows,total,page,keyword,loading,error,load,cancel } = usePaged<HxRemoteOption>(
  params=>props.request(params), ()=>props.pageSize, item=>item.value)
const keys = computed(() => Array.isArray(model.value) ? model.value : model.value == null || model.value === '' ? [] : [model.value])
const cached = shallowRef<HxRemoteOption[]>([])
const resolveError = ref(''), retry = ref(0)
watch([keys, rows, ()=>props.resolve, retry], async (_, __, cleanup) => {
  const controller = new AbortController()
  cleanup(()=>controller.abort())
  resolveError.value = ''
  const byKey = new Map([...cached.value, ...rows.value].map(item=>[item.value,item]))
  cached.value = keys.value.flatMap(key=>byKey.get(key) ?? [])
  const missing = keys.value.filter(k=>!cached.value.some(o=>o.value===k))
  if (!missing.length || !props.resolve) return
  try {
    const found = await props.resolve(missing,controller.signal)
    if (controller.signal.aborted) return
    cached.value = [...cached.value, ...found.filter(o=>missing.includes(o.value))]
    if (missing.some(k=>!found.some(o=>o.value===k))) resolveError.value = '部分已选项无法回显'
  } catch {
    if (!controller.signal.aborted) resolveError.value = '已选项加载失败'
  }
}, {immediate:true,deep:true})
// Prime Element Plus's selected labels while closed. Off-page values must
// stay removable and must not be keyboard options in the open menu.
const options = computed(()=>open.value ? rows.value : cached.value)
let pendingText = ''
function visibility(visible:boolean) {
  open.value = visible
  if (visible) load(1,pendingText)
  else {
    pendingText = ''
    cancel()
  }
}
function search(text:string) {
  pendingText = text
  if (open.value) load(1,text,props.debounce)
}
watch(()=>props.request,()=>{ cached.value=[]; retry.value++; if (open.value) load(1,''); else rows.value=[] })
</script>
<template>
  <div class="hx-remote">
    <el-select v-model="model" remote filterable clearable :multiple="multiple" :disabled="disabled"
      :placeholder="placeholder" :remote-method="search" :debounce="0" :loading="loading" loading-text="加载中…"
      :reserve-keyword="false" @change="emit('change',$event)" @visible-change="visibility">
      <el-option v-for="o in options" :key="o.value" :value="o.value" :label="o.label" :disabled="o.disabled" />
      <template #empty><div class="hx-remote-empty" style="min-height:48px"><HxLoading v-if="loading" label="正在查询" :delay="120" /><template v-else>{{ error || '暂无匹配项' }}</template></div></template>
      <template #footer>
        <div class="hx-control-line" @mousedown.prevent>
          <template v-if="error">
            <span role="alert">{{ error }}</span>
            <el-button link type="primary" @click="load(page)">重试</el-button>
          </template>
          <template v-else-if="total > pageSize">
            <el-button link :disabled="page<=1 || loading" @click="load(page-1,keyword)">上一页</el-button>
            <span>{{ page }} / {{ Math.ceil(total/pageSize) }}</span>
            <el-button link :disabled="page*pageSize>=total || loading" @click="load(page+1,keyword)">下一页</el-button>
          </template>
          <span v-else-if="!loading">共 {{ total }} 项</span>
        </div>
      </template>
    </el-select>
    <div v-if="resolveError" role="alert">{{ resolveError }} <el-button link @click="retry++">重新加载</el-button></div>
  </div>
</template>
