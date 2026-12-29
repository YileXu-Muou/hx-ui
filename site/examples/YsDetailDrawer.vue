<script setup lang="ts">
import { ref } from 'vue'
import { YsDetailDrawer, YsButton, YsDetailCard, YsKvGrid } from '@hx/ui'
const open = ref(false), full = ref(false), tab = ref('info')
</script>

<template>
  <YsButton @click="open = true">查看订单详情</YsButton>
  <YsDetailDrawer v-model="open" v-model:fullscreen="full" v-model:active-tab="tab"
    title="订单 PO-1062" status-label="已完成" status-tone="done"
    :tabs="[{ key:'info', label:'基本信息' }, { key:'log', label:'操作记录' }]">
    <YsDetailCard v-if="tab === 'info'" title="订单信息" icon="contract">
      <YsKvGrid :items="[{label:'金额',value:'¥ 12,800.00'},{label:'区域',value:'华东'}]" />
    </YsDetailCard>
    <p v-else>08 月 18 日 · 已完成交付</p>
    <template #footer-right><YsButton @click="open = false">关闭</YsButton></template>
  </YsDetailDrawer>
</template>
