<script setup lang="ts">
import List from './List.vue'
import Tree from './Tree.vue'
import Detail from './Detail.vue'
import Overview from './Overview.vue'
import Form from './Form.vue'
import Picker from './Picker.vue'
import Edit from './Edit.vue'
import ImportPage from './Import.vue'
import { ref } from 'vue'
import { HxGrid } from '@hx/ui/grid'
import { HxText, HxFormDrawer, HxDetailDrawer, fmtMoney, fmtPercent, fmtNumber, useSelection } from '@hx/ui'
import { fmtMoney as oldMoney } from '@hx/ui/grid'
const local=useSelection<{id:number}>(row=>row.id)
const rows=[{id:0},{id:1},{id:2},{id:3}]
const grid=ref<InstanceType<typeof HxGrid>>()
const layout=ref('')
const columns=[{field:'id',headerName:'编号'},{field:'a'},{field:'b'}]
async function roundTrip() {
  const api=grid.value!.getApi()!
  api.moveColumns(['b'],1)
  api.setColumnsVisible(['a'],false)
  api.setColumnsPinned(['b'],'left')
  api.applyColumnState({state:[{colId:'b',width:183}]})
  const view=grid.value!.captureView()
  await grid.value!.applyView()
  await grid.value!.applyView(view)
  layout.value=api.getColumnState().map(c=>[c.colId,c.pinned,c.hide,c.width].join('/')).join('|')
}
const outer=ref(false), inner=ref(false), saved=ref(0)
</script>
<template>
  <div id="pages">
    <HxText :value="[oldMoney(0,''),fmtMoney(100,{currency:'USD',locale:'en-US'}),fmtPercent(.5),fmtNumber(7)].join('|')" />
    <List/><Tree/><Detail/><Overview/><Form/><Picker/><Edit/><ImportPage/>
    <div id="local">
      <button id="round" @click="roundTrip">恢复列状态</button>
      <output id="layout">{{ layout }}</output>
      <HxGrid ref="grid" :column-defs="columns" :row-data="rows" :selection="local.binding"
        :page-sizes="[2]" :page-size="2" height="150px" />
      <span>本地选择 {{ local.count.value }}</span>
    </div>
    <button id="open-detail" @click="outer=true">嵌套详情</button>
    <HxDetailDrawer v-model="outer" title="外层详情">
      <button id="open-form" @click="inner=true">内层表单</button>
      <HxFormDrawer v-model="inner" title="内层表单" :shortcuts="{save:(e:KeyboardEvent)=>e.ctrlKey && e.key==='Enter'}" @submit="saved++">
        <span id="save-count">{{ saved }}</span>
      </HxFormDrawer>
    </HxDetailDrawer>
  </div>
</template>
