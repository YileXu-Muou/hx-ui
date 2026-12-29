<script setup lang="ts">
import { computed, ref } from 'vue'
import { HxAdvancedFilter, createFilterPredicate, type HxFilter, type HxSearchField } from '@hx/ui'
const fields:HxSearchField[] = [
  {key:'amount', label:'金额', type:'number'}, {key:'name', label:'名称'}, {key:'date',label:'日期',type:'date'},
]
const data = [
  {name:'包装材料',amount:80,date:'2026-08-12'},
  {name:'亚克力板',amount:320,date:'2026-08-14'},
  {name:'铝合金支架',amount:640,date:''},
]
const filter = ref<HxFilter>({logic:'and',rules:[{field:'amount',op:'between',value:100,end:500}]})
const matches = computed(()=>data.filter(createFilterPredicate(filter.value,fields)))
</script>
<template>
  <HxAdvancedFilter v-model="filter" :fields="fields" />
  <p role="status">匹配 {{ matches.length }} 条 · {{ matches.map(r=>r.name).join('、') || '无结果' }}</p>
</template>
