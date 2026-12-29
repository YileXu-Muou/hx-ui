<script setup lang="ts">
import { ref } from 'vue'
import { HxGrid, hxOpsCell, type HxColumn, type GridQueryPayload } from '@hx/ui/grid'

const server = ref(false)
const rows = ref([{id:3}, {id:2}, {id:1}])
const query = ref<GridQueryPayload>()
const requests = ref(0)
const page = ref(1)
const selection = ref<{id:number}[]>([])
const action = ref(0)
const columns: HxColumn[] = [
  { field:'id', headerName:'编号' },
  { colId:'_ops', headerName:'操作', cellRenderer:hxOpsCell(row => [
    { label:'选择'+row.id, onClick:() => { action.value = row.id } },
  ]) },
]
</script>
<template>
  <button id="server" @click="server = true; page = 1">服务端</button>
  <output id="result">{{ requests }}|{{ query?.sortDir }}|{{ page }}|{{ selection.length }}|{{ action }}</output>
  <HxGrid :key="String(server)" :column-defs="columns" :row-data="server ? rows.slice(0, 2) : rows"
    selectable :pagination="true" :page-size="2" :page-sizes="[2, 4]" :server-pagination="server"
    :page="page" :total="10" @query-change="query = $event; requests++"
    @selection-change="selection = $event" @page-change="page = $event.page" />
</template>
