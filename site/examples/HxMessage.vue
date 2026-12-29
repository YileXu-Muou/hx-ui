<script setup lang="ts">
import { ref } from 'vue'
import { HxButton, HxMessage } from '@hx/ui'
const archived=ref(false)
function archive() {
  archived.value=true
  HxMessage({message:'已归档 1 项',type:'success',duration:6000,
    action:{label:'撤销',run:()=>{archived.value=false}}})
}
</script>
<template>
  <div style="display:flex;flex-wrap:wrap;gap:10px">
    <HxButton type="primary" @click="HxMessage.success('已保存修改')">保存成功</HxButton>
    <HxButton @click="HxMessage.warning('请先选择记录')">警告</HxButton>
    <HxButton @click="HxMessage.error('加载失败，请稍后重试')">错误</HxButton>
    <HxButton :disabled="archived" @click="archive">{{ archived?'已归档':'归档并提示撤销' }}</HxButton>
  </div>
</template>
