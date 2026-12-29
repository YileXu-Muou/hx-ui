<script setup lang="ts">
import { ref } from 'vue'
import { HxFormDrawer, HxSkeleton, HxLoading, HxProgress, HxMenuIcon, HxIcon } from '@hx/ui'
import { Search } from '@hx/ui/icons'
import { HxGrid } from '@hx/ui/grid'
const loading=ref(true), drawer=ref(false)
const rows=ref<{id:number;name:string}[]>([])
function finish() {
  rows.value=[{id:1,name:'第一行'}]
  loading.value=false
}
</script>
<template>
  <div id="feedback">
    <HxIcon name="search" label="查询" /><Search/><HxMenuIcon name="sales"/>
    <HxProgress :percentage="109" />
    <HxLoading dots label="正在回复"/>
    <div class="hx-progress-cell" style="height:36px"><div class="hx-progress-track"><div class="hx-progress-fill is-ok"/></div></div>
    <button id="finish" @click="finish">完成</button>
    <button id="refresh" @click="loading=true">刷新</button>
    <button id="open" @click="drawer=true">打开</button>
    <HxGrid :column-defs="[{field:'id',width:110},{field:'name',flex:1}]" :row-data="rows" :loading="loading" selectable height="320px"/>
    <HxFormDrawer v-model="drawer" title="录入" :loading="loading">
      <template #skeleton><HxSkeleton variant="form" :columns="3" :rows="2" /></template>
      <p id="loaded">已载入</p>
    </HxFormDrawer>
  </div>
</template>
