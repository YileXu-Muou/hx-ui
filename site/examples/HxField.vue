<script setup lang="ts">
import { ref } from 'vue'
import { HxField, HxInput } from '@hx/ui'
const name = ref('智能温控仪')
</script>

<template>
  <HxField label="产品名称" required hint="使用便于识别的产品名称">
    <HxInput v-model="name" aria-label="产品名称" />
  </HxField>
</template>
