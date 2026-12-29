<script setup lang="ts">
import { ref } from 'vue'
import { HxMoneyInput } from '@hx/ui'
const amount = ref<number | undefined>(12800)
</script>

<template>
  <HxMoneyInput v-model="amount" prefix="¥" :precision="2" suffix="元" />
</template>
