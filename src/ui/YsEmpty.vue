<script setup lang="ts">
defineProps<{ description?: string }>()
</script>
<template>
  <el-empty :image-size="72" :description="description || '暂无数据'"><slot /></el-empty>
</template>
