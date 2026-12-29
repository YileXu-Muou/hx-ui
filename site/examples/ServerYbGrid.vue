<script setup lang="ts">
import { computed, ref } from 'vue'
import { YsInput, YsBatchBar, YsButton, YsTableTools, YsDetailDrawer, YsKvGrid } from '@hx/ui'
import { ServerYbGrid, ybMoneyCell, ybLinkCell, ybPillCell, fmtMoney } from '@hx/ui/grid'
import type { ColDef } from 'yb-grid'

const grid = ref<InstanceType<typeof ServerYbGrid>>()
const rows = ref(['轻型支架','光纤模块','温度传感器','铝合金框架','配电单元','电源模块'].map((name,i) => ({
  id: 1062-i, name, amount: [12800,3420,6800,3100,780,4200][i], done:i % 2 === 0
})))
type Order = typeof rows.value[number]
const query = ref(''), busy = ref(false), open = ref(false)
const selected = ref<Order[]>([]), current = ref<Order>()
const visible = computed(() => rows.value.filter(row => row.name.includes(query.value.trim())))
const columns: ColDef[] = [
  {field:'id', headerName:'订单号', cellRenderer:ybLinkCell(row => 'PO-'+row.id, row => {
    current.value = row
    open.value = true
  })},
  {field:'name', headerName:'商品名称', flex:1},
  {field:'amount', headerName:'金额', cellRenderer:ybMoneyCell()},
  {field:'done', headerName:'交付状态', cellRenderer:ybPillCell(row => row.done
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
  <section class="ys-stage">
    <div class="ys-toolbar">
      <YsBatchBar :count="selected.length" @clear="grid?.deselectAll()">
        <template #toolbar>
          <YsInput v-model="query" clearable placeholder="搜索商品名称" style="width:180px" />
          <YsTableTools :loading="busy" @refresh="refresh" @open-cols="grid?.openColumnSettings()" />
        </template>
        <YsButton size="small" @click="finish">标记已交付</YsButton>
      </YsBatchBar>
    </div>
    <ServerYbGrid ref="grid" seamless selectable storage-key="demo.orders" :column-defs="columns"
      :row-data="visible" :loading="busy" :fill-ratio=".6" @selection-change="selected = $event" />
    <YsDetailDrawer v-if="current" v-model="open" :title="'订单 PO-'+current.id">
      <YsKvGrid :items="[{label:'商品名称',value:current.name},{label:'金额',value:fmtMoney(current.amount)}]" />
    </YsDetailDrawer>
  </section>
</template>
