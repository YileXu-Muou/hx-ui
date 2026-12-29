<script setup lang="ts">
import { HxStatusTag } from '@hx/ui'

</script>

<template>
  <div style="display:flex;gap:8px;flex-wrap:wrap">
    <HxStatusTag tone="ok">已完成</HxStatusTag>
    <HxStatusTag tone="info">进行中</HxStatusTag>
    <HxStatusTag tone="warn">待审核</HxStatusTag>
  </div>
</template>
