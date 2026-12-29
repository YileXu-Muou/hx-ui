<script setup lang="ts">
defineProps<{ count: number }>()
defineEmits<{ clear: [] }>()
</script>
<template>
  <div v-if="count > 0" class="ys-batch-strip">
    <span class="ys-batch-count">已选 {{ count }} 项</span><span class="ys-batch-sep"/>
    <slot />
    <el-button link class="ys-batch-clear" @click="$emit('clear')">取消选择</el-button>
  </div>
  <div v-else class="ys-toolbar-row"><slot name="toolbar" /></div>
</template>
