<script setup lang="ts">
defineProps<{ message: string }>()
defineEmits<{ retry: [] }>()
</script>

<template>
  <el-alert v-if="message" type="error" show-icon :closable="false" data-testid="list-load-error">
    <template #title>
      {{ message }}
      <el-button link type="primary" @click="$emit('retry')">重新加载</el-button>
    </template>
  </el-alert>
</template>
