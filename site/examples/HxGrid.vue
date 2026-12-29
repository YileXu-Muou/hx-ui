<script setup lang="ts">
import { computed, ref } from 'vue'
import { HxInput, HxBatchBar, HxButton, HxTableTools, HxDetailDrawer, HxKvGrid } from '@hx/ui'
import { HxGrid, hxMoneyCell, hxLinkCell, hxPillCell, fmtMoney } from '@hx/ui/grid'
import type { HxColumn } from '@hx/ui/grid'

const grid = ref<InstanceType<typeof HxGrid>>()
const rows = ref(['轻型支架','光纤模块','温度传感器','铝合金框架','配电单元','电源模块'].map((name,i) => ({
  id: 1062-i, name, amount: [12800,3420,6800,3100,780,4200][i], done:i % 2 === 0
})))
type Order = typeof rows.value[number]
const query = ref(''), busy = ref(false), open = ref(false)
const selected = ref<Order[]>([]), current = ref<Order>()
const visible = computed(() => rows.value.filter(row => row.name.includes(query.value.trim())))
const columns: HxColumn[] = [
  {field:'id', headerName:'订单号', cellRenderer:hxLinkCell(row => 'PO-'+row.id, row => {
    current.value = row
    open.value = true
  })},
  {field:'name', headerName:'商品名称', flex:1, minWidth:180},
  {field:'amount', headerName:'金额', width:160, align:'right', cellRenderer:hxMoneyCell()},
  {field:'done', headerName:'交付状态', cellRenderer:hxPillCell(row => row.done
    ? { text:'已交付', tone:'ok' } : { text:'待交付', tone:'warn' })}
]
function finish() {
  const ids = new Set(selected.value.map(row => row.id))
  rows.value = rows.value.map(row => ids.has(row.id) ? {...row,done:true} : row)
  grid.value?.deselectAll()
}
function refresh() {
  busy.value = true
  setTimeout(() => { busy.value = false }, 700)
}
</script>

<template>
  <section class="hx-stage">
    <div class="hx-toolbar">
      <HxBatchBar :count="selected.length" @clear="grid?.deselectAll()">
        <template #toolbar>
          <HxInput v-model="query" clearable placeholder="搜索商品名称" style="width:180px" />
          <HxTableTools :loading="busy" @refresh="refresh" @open-cols="grid?.openColumnSettings()" />
        </template>
        <HxButton size="small" @click="finish">标记已交付</HxButton>
      </HxBatchBar>
    </div>
    <HxGrid ref="grid" refresh-mode="bar" seamless selectable storage-key="demo.orders" :column-defs="columns"
      :row-data="visible" :loading="busy" :fill-ratio=".6" @selection-change="selected = $event" />
    <HxDetailDrawer v-if="current" v-model="open" :title="'订单 PO-'+current.id">
      <HxKvGrid :items="[{label:'商品名称',value:current.name},{label:'金额',value:fmtMoney(current.amount)}]" />
    </HxDetailDrawer>
  </section>
</template>
