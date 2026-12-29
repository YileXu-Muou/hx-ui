<script setup lang="ts">
import { ref } from 'vue'
import { HxDetailDrawer, HxButton, HxDetailCard, HxKvGrid } from '@hx/ui'
const open = ref(false), full = ref(false), tab = ref('info')
</script>

<template>
  <HxButton @click="open = true">查看订单详情</HxButton>
  <HxDetailDrawer v-model="open" v-model:fullscreen="full" v-model:active-tab="tab"
    title="订单 PO-1062" status-label="已完成" status-tone="done"
    :tabs="[{ key:'info', label:'基本信息' }, { key:'log', label:'操作记录' }]">
    <HxDetailCard v-if="tab === 'info'" title="订单信息" icon="contract">
      <HxKvGrid :items="[{label:'金额',value:'¥ 12,800.00'},{label:'区域',value:'华东'}]" />
    </HxDetailCard>
    <p v-else>08 月 18 日 · 已完成交付</p>
    <template #footer-right><HxButton @click="open = false">关闭</HxButton></template>
  </HxDetailDrawer>
</template>
