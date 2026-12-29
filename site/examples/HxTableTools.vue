<script setup lang="ts">
import { ref } from 'vue'
import { HxTableTools } from '@hx/ui'
import { ElMessage } from 'element-plus'
const busy = ref(false)
function refresh() {
  busy.value = true
  setTimeout(() => { busy.value = false }, 800)
}
</script>

<template>
  <HxTableTools :loading="busy" :total-cols="8" :visible-cols="6"
    @refresh="refresh" @open-cols="ElMessage.info('完整列设置请体验高级表格')" />
</template>
