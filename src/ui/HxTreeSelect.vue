<script setup lang="ts">
import type { HxKey } from './paged'
import { useTreeSource, type HxTreeProps, type HxTreeNode } from './tree'
const props = defineProps<HxTreeProps & {
  multiple?: boolean
  disabled?: boolean
  allowParent?: boolean
  placeholder?: string
  cacheData?: HxTreeNode[]
}>()
const model = defineModel<HxKey | HxKey[] | null>()
const emit = defineEmits<{ change: [value:typeof model.value] }>()
const {load,error} = useTreeSource(props)
</script>
<template>
  <div class="hx-tree-select">
    <el-tree-select v-model="model" node-key="id" :data="data" :disabled="disabled"
      :check-strictly="allowParent" filterable clearable :multiple="multiple" :show-checkbox="multiple"
      :placeholder="placeholder || '搜索或选择分类'" :lazy="!!loadChildren" :load="load"
      :cache-data="cacheData" :props="{value:'id',label:'label',children:'children',isLeaf:'isLeaf'}"
      @change="emit('change',$event)" />
    <div v-if="error" class="hx-inline-error" role="alert">{{ error }}</div>
  </div>
</template>
