<script setup lang="ts">
import { ref } from 'vue'
import { HxButton, HxConfirm } from '@hx/ui'
const result=ref('')
async function ask(danger=false) {
  const ok=await HxConfirm(danger
    ? {title:'批量删除',message:'删除后无法恢复。',count:3,danger:true,requireText:'删除',confirmText:'确认删除'}
    : '确定提交本次修改吗？')
  result.value=ok?'已确认':'已取消'
}
</script>
<template>
  <HxButton @click="ask()">普通确认</HxButton>
  <HxButton type="danger" plain @click="ask(true)">批量删除</HxButton>
  <p role="status">{{ result }}</p>
</template>
