<script setup lang="ts">
import { ref } from 'vue'
import type { FormRules } from 'element-plus'
import { HxPageHeader, HxSectionedFormDrawer, HxInput, HxMoneyInput, HxKvGrid, HxMessage, useFormGuard } from '@hx/ui'
const open=ref(false), drawer=ref<InstanceType<typeof HxSectionedFormDrawer>>()
const model=ref({name:'',code:'',min:1,max:10})
const {save,saving,beforeClose,error}=useFormGuard(model,{active:open})
const rules:FormRules={
  name:[{required:true,whitespace:true,message:'请输入名称'},{max:30,message:'名称最多 30 字'}],
  code:[{required:true,message:'请输入编号'},{asyncValidator:async (_,v)=>{
    if (v==='000') throw Error('编号 000 已停用')
  },trigger:'blur'}],
  max:[{validator:(_,v,done)=>done(v>=model.value.min ? undefined : Error('上限不能小于下限'))}],
}
async function submit() {
  if (!await drawer.value?.validate()) return
  const ok=await save(async data=>{
    if (data.code==='001') {
      await drawer.value?.showErrors({code:'编号 001 已被其他记录使用'})
      throw Error('请更换编号')
    }
  })
  if (ok) {
    open.value=false
    HxMessage.success('已保存')
  }
}
</script>
<template>
  <section class="hx-page">
    <HxPageHeader title="参数设置" subtitle="编号 000 已停用，001 已被占用">
      <el-button type="primary" @click="open=true">编辑参数</el-button>
    </HxPageHeader>
    <HxKvGrid :items="[{label:'名称',value:model.name},{label:'编号',value:model.code},{label:'范围',value:model.min+' – '+model.max}]" />
    <HxSectionedFormDrawer ref="drawer" v-model="open" title="编辑参数" layout-key="demo.v5.form" mode="edit"
      :model="model" :rules="rules" :before-close="beforeClose" :saving="saving" :error="error" @submit="submit"
      :sections="[{key:'base',label:'基础信息'},{key:'range',label:'编号和范围',collapsed:true}]">
      <template #base>
        <el-form-item label="名称" prop="name" data-form-field="name"><HxInput v-model="model.name" /></el-form-item>
      </template>
      <template #range>
        <el-form-item label="编号" prop="code" data-form-field="code"><HxInput v-model="model.code" /></el-form-item>
        <el-form-item label="下限" prop="min" data-form-field="min"><HxMoneyInput v-model="model.min" /></el-form-item>
        <el-form-item label="上限" prop="max" data-form-field="max"><HxMoneyInput v-model="model.max" /></el-form-item>
      </template>
    </HxSectionedFormDrawer>
  </section>
</template>
