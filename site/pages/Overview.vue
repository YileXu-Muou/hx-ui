<script setup lang="ts">
import { computed, ref } from 'vue'
import { HxPageHeader, HxKpiBar, HxProgress, fmtNumber, fmtMoney, fmtPercent } from '@hx/ui'
import { HxGrid, type HxColumn, hxMoneyCell } from '@hx/ui/grid'
const range=ref('全部')
const data=['华东','华南','华北','西南'].map((area,id)=>({id,area,amount:2100+id*825,done:36+id*13,goal:80}))
const rows=computed(()=>data.filter(r=>range.value==='全部' || range.value===r.area))
const total=(key:'amount'|'done'|'goal')=>rows.value.reduce((n,r)=>n+r[key],0)
const rate=computed(()=>total('done')/total('goal'))
const columns:HxColumn[]=[
  {field:'area',headerName:'区域',flex:1},{field:'done',headerName:'已完成'},
  {field:'goal',headerName:'计划数'},{field:'amount',headerName:'金额',align:'right',cellRenderer:hxMoneyCell()},
]
</script>
<template>
  <section class="hx-page">
    <HxPageHeader title="交付概览" subtitle="本月">
      <el-select v-model="range" aria-label="统计范围" style="width:130px">
        <el-option v-for="item in ['全部',...data.map(r=>r.area)]" :key="item" :value="item" />
      </el-select>
    </HxPageHeader>
    <HxKpiBar :items="[{label:'完成数',value:fmtNumber(total('done'),{precision:0})},
      {label:'已交付金额',value:fmtMoney(total('amount')),tone:'blue'},{label:'完成率',value:fmtPercent(rate),tone:'ok'}]" />
    <HxProgress label="计划进度" :percentage="Math.round(100*rate)" />
    <HxGrid :row-data="rows" :column-defs="columns" height="220px" :pagination="false" />
  </section>
</template>
