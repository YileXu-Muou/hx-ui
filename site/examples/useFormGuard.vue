<script setup lang="ts">
import { ref } from 'vue'
import { HxFormDrawer, HxButton, HxInput, HxField, useFormGuard } from '@hx/ui'
const open=ref(false), fail=ref(false)
const form=ref({name:'材料清单'})
const { dirty, saving, error, beforeClose, save }=useFormGuard(form,{active:open})
async function submit() {
  const ok=await save(async data=>{
    if (!data.name.trim()) throw new Error('请输入名称')
    await new Promise(resolve=>setTimeout(resolve,600))
    if (fail.value) { fail.value=false; throw new Error('暂时无法保存，内容已保留，请重试') }
  })
  if (ok) open.value=false
}
</script>
<template>
  <HxButton type="primary" @click="open=true">编辑清单</HxButton>
  <HxFormDrawer v-model="open" title="编辑清单" :before-close="beforeClose" :saving="saving" :error="error" @submit="submit">
    <HxField label="名称"><HxInput v-model="form.name" :disabled="saving" /></HxField>
    <el-checkbox v-model="fail">模拟下次保存失败</el-checkbox>
    <template #footer-left>{{ dirty ? '有未保存的修改' : '已保存' }}</template>
  </HxFormDrawer>
</template>
