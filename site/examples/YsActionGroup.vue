<script setup lang="ts">
import { YsActionGroup } from '@hx/ui'
import { ElMessage } from 'element-plus'
</script>

<template>
  <YsActionGroup :actions="[
    { label:'查看详情', onClick:() => ElMessage.info('查看详情') },
    { label:'编辑', onClick:() => ElMessage.info('打开编辑') },
    { label:'移除', tone:'danger', onClick:() => ElMessage.warning('移除操作示例') }
  ]" />
</template>
