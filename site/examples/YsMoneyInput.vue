<script setup lang="ts">
import { ref } from 'vue'
import { YsMoneyInput } from '@hx/ui'
const amount = ref<number | undefined>(12800)
</script>

<template>
  <YsMoneyInput v-model="amount" prefix="¥" :precision="2" suffix="元" />
</template>
