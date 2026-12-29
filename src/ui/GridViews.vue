<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { usePreferences } from '../preferences'
import type { HxGridView, HxViewSet } from './gridViews'
import { HxConfirm } from './feedback'

const props=defineProps<{storageKey:string; capture:()=>HxGridView}>()
const emit=defineEmits<{apply:[view?:HxGridView]}>()
const prefs=usePreferences()
const selected=ref(''), name=ref(''), error=ref('')
const saved=computed(()=>prefs.getPref(props.storageKey).views)
const items=computed(()=>Array.isArray(saved.value?.items) ? saved.value.items.filter(item=>
  typeof item?.name==='string' && Array.isArray(item.view?.columns) && item.view.columns.every(col=>typeof col?.colId==='string')
  && Number.isSafeInteger(item.view.pageSize) && item.view.pageSize>0) : [])
const active=computed(()=>items.value.find(item=>item.name===selected.value))
function select(key:string) {
  selected.value=key
  name.value=error.value=''
  emit('apply',active.value?.view)
}
watch(()=>props.storageKey,()=>{
  selected.value=name.value=error.value=''
  const preferred=items.value.find(item=>item.name===saved.value?.preferred)
  if (preferred) select(preferred.name)
},{immediate:true})
function store(list:HxViewSet['items'],preferred?:string) {
  if (!prefs.saveGridViews(props.storageKey,{items:list,preferred})) {
    error.value='保存失败，原视图已保留'
    return false
  }
  error.value=name.value=''
  return true
}
function save(mode:'new'|'copy'|'rename'|'update') {
  const key=mode==='update' ? selected.value : name.value.trim()
  if (!key || (mode!=='update' && items.value.some(i=>i.name===key))) {
    error.value='请填写未使用的视图名称'
    return
  }
  const old=active.value
  const view=mode==='copy' || mode==='rename' ? old!.view : props.capture()
  const replacing=mode==='rename' || mode==='update'
  const list=replacing ? items.value.map(i=>i===old ? {name:key,view} : i) : [...items.value,{name:key,view}]
  const preferred=saved.value?.preferred
  if (store(list,replacing && preferred===old?.name ? key : preferred)) {
    selected.value=key
    if (mode==='copy') select(key)
  }
}
async function remove() {
  const old=active.value, pref=saved.value
  if (!old || !await HxConfirm({message:'删除视图「'+old.name+'」？',danger:true}) || saved.value!==pref || active.value!==old) return
  if (store(items.value.filter(i=>i!==old),pref?.preferred===old.name ? undefined : pref?.preferred)) select('')
}
</script>
<template>
  <div class="hx-control-line hx-grid-views">
    <el-select aria-label="个人视图" :model-value="selected" placeholder="个人视图" style="width:175px" @change="select">
      <el-option v-for="item in items" :key="item.name" :value="item.name"
        :label="item.name+(item.name===saved?.preferred?' · 默认':'')" />
    </el-select>
    <el-button link @click="select('')">恢复系统视图</el-button>
    <el-popover trigger="click" :width="290" placement="bottom-start">
      <template #reference><el-button link type="primary">管理视图</el-button></template>
      <div class="hx-control-line">
        <el-input v-model="name" maxlength="40" placeholder="新视图名称" />
        <el-button size="small" type="primary" @click="save('new')">保存为新视图</el-button>
        <template v-if="active">
          <el-button size="small" @click="save('rename')">重命名</el-button>
          <el-button size="small" @click="save('copy')">复制视图</el-button>
          <el-button link @click="save('update')">更新当前视图</el-button>
          <el-button link @click="store(items,saved?.preferred===selected ? undefined : selected)">
            {{ saved?.preferred===selected?'取消默认':'设为默认视图' }}
          </el-button>
          <el-button link type="danger" @click="remove">删除视图</el-button>
        </template>
        <span v-if="error" role="alert">{{ error }}</span>
      </div>
    </el-popover>
  </div>
</template>
<style scoped>
.hx-grid-views {padding:8px 0}
</style>
