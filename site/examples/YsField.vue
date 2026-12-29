<script setup lang="ts">
import { ref } from 'vue'
import { YsField, YsInput } from '@hx/ui'
const name = ref('智能温控仪')
</script>

<template>
  <YsField label="产品名称" required hint="使用便于识别的产品名称">
    <YsInput v-model="name" aria-label="产品名称" />
  </YsField>
</template>
