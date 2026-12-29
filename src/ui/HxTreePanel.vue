<script setup lang="ts">
import { ref, watch } from 'vue'
import type { HxKey } from './paged'
import { useTreeSource, type HxTreeProps, type HxTreeNode } from './tree'
const props = defineProps<HxTreeProps & { title?:string; defaultExpandAll?:boolean }>()
const value = defineModel<HxKey|null>()
const width = defineModel<number>('width',{default:220})
const emit = defineEmits<{ select:[node:HxTreeNode | null] }>()
const {load,error} = useTreeSource(props)
const tree = ref<{filter:(q:string)=>void; setCurrentKey:(key:HxKey|null)=>void}>()
const query=ref('')
const fit=(w:number)=>Math.max(160,Math.min(480,w))
function begin(event:PointerEvent) {
  const handle=event.currentTarget as HTMLElement
  handle.setPointerCapture(event.pointerId)
  const initial=fit(width.value)
  handle.onpointermove=e=>{ width.value=fit(Math.round(initial+e.clientX-event.clientX)) }
  handle.onlostpointercapture=()=>{handle.onpointermove=handle.onlostpointercapture=null}
}
function select(node:HxTreeNode | null) {
  if (node?.disabled) {
    tree.value?.setCurrentKey(value.value ?? null)
    return
  }
  value.value=node?.id ?? null
  emit('select',node)
}
watch(value,key=>tree.value?.setCurrentKey(key ?? null))
watch(query,q=>tree.value?.filter(q.trim().toLowerCase()))
const match=(q:string,node:Record<string,any>)=>String(node.label).toLowerCase().includes(q)
</script>
<template>
  <div class="hx-tree-panel" :style="{'--hx-tree-width':fit(width)+'px'}">
    <aside>
      <div class="hx-control-line">
        <strong>{{ title || '分类' }}</strong>
        <el-button link type="primary" @click="select(null);query=''">全部</el-button>
      </div>
      <el-input v-model="query" clearable placeholder="搜索分类" />
      <div v-if="error" role="alert" class="hx-inline-error">{{ error }}</div>
      <el-tree ref="tree" :data="data" :current-node-key="value ?? undefined" node-key="id" highlight-current
        :filter-node-method="match" :load="load" :lazy="!!loadChildren" :default-expand-all="defaultExpandAll"
        :expand-on-click-node="false" empty-text="暂无分类" @node-click="select" />
    </aside>
    <div role="separator" tabindex="0" class="hx-tree-divider" aria-label="分类栏宽度" aria-orientation="vertical"
      :aria-valuenow="fit(width)" :aria-valuemin="160" :aria-valuemax="480" @pointerdown="begin"
      @keydown.left.prevent="width=fit(width-12)" @keydown.right.prevent="width=fit(width+12)" />
    <div class="hx-tree-content"><slot :value="value" /></div>
  </div>
</template>
