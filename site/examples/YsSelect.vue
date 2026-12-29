<script setup lang="ts">
import { ref } from 'vue'
import { YsSelect } from '@hx/ui'
const value = ref('华东区域')
</script>

<template>
  <YsSelect v-model="value" :options="['华东区域','华南区域','华北区域']" />
</template>
