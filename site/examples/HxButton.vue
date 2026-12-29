<script setup lang="ts">
import { ref } from 'vue'
import { HxButton } from '@hx/ui'
import { ElMessage } from 'element-plus'
const busy = ref(false)
function save() {
  if (busy.value) return
  busy.value = true
  setTimeout(() => {
    busy.value = false
    ElMessage.success('已保存')
  }, 700)
}
</script>

<template>
  <HxButton type="primary" :loading="busy" @click="save">保存</HxButton>
  <HxButton :disabled="busy" @click="ElMessage.info('已取消')">取消</HxButton>
</template>
