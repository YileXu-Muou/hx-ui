<script setup lang="ts">
import { ref } from 'vue'
import { HxSectionedFormDrawer, HxButton, HxInput, HxTextarea } from '@hx/ui'
const open = ref(false), name = ref('智能温控仪'), note = ref('交付后回访')
</script>

<template>
  <HxButton @click="open = true">自定义表单布局</HxButton>
  <HxSectionedFormDrawer v-model="open" layout-key="demo.order" title="编辑订单" mode="edit"
    :sections="[{key:'base',label:'商品名称',summary:name},{key:'note',label:'补充说明',summary:note}]"
    @submit="open = false">
    <template #base><HxInput v-model="name" aria-label="商品名称" /></template>
    <template #note><HxTextarea v-model="note" aria-label="补充说明" /></template>
  </HxSectionedFormDrawer>
</template>
