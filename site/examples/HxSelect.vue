<script setup lang="ts">
import { ref } from 'vue'
import { HxSelect } from '@hx/ui'
const value = ref('华东区域')
</script>

<template>
  <HxSelect v-model="value" :options="['华东区域','华南区域','华北区域']" />
</template>
