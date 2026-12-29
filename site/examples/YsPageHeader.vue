<script setup lang="ts">
import { YsPageHeader, YsButton } from '@hx/ui'
import { ElMessage } from 'element-plus'
</script>

<template>
  <YsPageHeader title="采购订单" subtitle="本月">
    <YsButton type="primary" @click="ElMessage.info('新建订单示例')">新建订单</YsButton>
  </YsPageHeader>
</template>
