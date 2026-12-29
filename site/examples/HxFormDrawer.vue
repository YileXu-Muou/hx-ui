<script setup lang="ts">
import { ref } from 'vue'
import { HxFormDrawer, HxButton, HxFormSection, HxField, HxInput, HxMoneyInput, HxTextarea } from '@hx/ui'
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
  <HxButton type="primary" @click="open = true">新建项目</HxButton>
  <HxFormDrawer v-model="open" title="新建项目" :saving="saving" :error="error" @submit="save">
    <HxFormSection title="项目信息" icon="project">
      <HxField label="项目名称" required><HxInput v-model="name" placeholder="请输入项目名称" /></HxField>
      <HxField label="预算"><HxMoneyInput v-model="budget" prefix="¥" :precision="2" /></HxField>
      <HxField label="备注" span="full"><HxTextarea v-model="note" /></HxField>
    </HxFormSection>
  </HxFormDrawer>
</template>
