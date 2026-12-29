<script setup lang="ts">
import { ref } from 'vue'
import { YsDatePicker } from '@hx/ui'
const value = ref('2026-08-18')
</script>

<template>
  <YsDatePicker v-model="value" mode="date" />
</template>
