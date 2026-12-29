<script setup lang="ts">
import { ref } from 'vue'
import { YsFormDrawer, YsButton, YsFormSection, YsField, YsInput, YsMoneyInput, YsTextarea } from '@hx/ui'
import { ElMessage } from 'element-plus'
const open = ref(false), saving = ref(false), error = ref('')
const name = ref(''), note = ref(''), budget = ref<number>()
function save() {
  if (saving.value) return
  if (!name.value.trim()) { error.value = '项目名称不能为空'; return }
  saving.value = true
  error.value = ''
  setTimeout(() => {
    saving.value = open.value = false
    ElMessage.success('项目已保存（演示）')
  }, 600)
}
</script>

<template>
  <YsButton type="primary" @click="open = true">新建项目</YsButton>
  <YsFormDrawer v-model="open" title="新建项目" :saving="saving" :error="error" @submit="save">
    <YsFormSection title="项目信息" icon="project">
      <YsField label="项目名称" required><YsInput v-model="name" placeholder="请输入项目名称" /></YsField>
      <YsField label="预算"><YsMoneyInput v-model="budget" prefix="¥" :precision="2" /></YsField>
      <YsField label="备注" span="full"><YsTextarea v-model="note" /></YsField>
    </YsFormSection>
  </YsFormDrawer>
</template>
