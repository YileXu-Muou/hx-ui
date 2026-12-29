<script setup lang="ts">
import { HxPageHeader, HxButton } from '@hx/ui'
import { ElMessage } from 'element-plus'
</script>

<template>
  <HxPageHeader title="采购订单" subtitle="本月">
    <HxButton type="primary" @click="ElMessage.info('新建订单示例')">新建订单</HxButton>
  </HxPageHeader>
</template>
