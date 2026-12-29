<script setup lang="ts">
import { YsStatusTag } from '@hx/ui'

</script>

<template>
  <div style="display:flex;gap:8px;flex-wrap:wrap">
    <YsStatusTag tone="ok">已完成</YsStatusTag>
    <YsStatusTag tone="info">进行中</YsStatusTag>
    <YsStatusTag tone="warn">待审核</YsStatusTag>
  </div>
</template>
