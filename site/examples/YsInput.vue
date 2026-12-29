<script setup lang="ts">
import { ref } from 'vue'
import { YsInput } from '@hx/ui'
import { Search } from '@element-plus/icons-vue'
const text = ref('')
</script>

<template>
  <YsInput v-model="text" :prefix-icon="Search" clearable placeholder="搜索客户名称" />
</template>
