<script setup lang="ts">
defineProps<{ count: number }>()
defineEmits<{ clear: [] }>()
</script>
<template>
  <div v-if="count > 0" class="hx-batch-strip">
    <span class="hx-batch-count">已选 {{ count }} 项</span><span class="hx-batch-sep"/>
    <slot />
    <el-button link class="hx-batch-clear" @click="$emit('clear')">取消选择</el-button>
  </div>
  <div v-else class="hx-toolbar-row"><slot name="toolbar" /></div>
</template>
