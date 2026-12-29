<script setup lang="ts">
import type { HxSearchField, HxValue } from './query'
import HxDatePicker from './HxDatePicker.vue'
import HxSelect from './HxSelect.vue'
defineProps<{ field: HxSearchField; label?: string }>()
const value = defineModel<HxValue>()
</script>
<template>
  <HxSelect v-if="field.type === 'select'" v-model="value" :aria-label="label || field.label"
    :options="field.options" :placeholder="field.placeholder" />
  <HxDatePicker v-else-if="field.type === 'date'" :model-value="value as string" :aria-label="label || field.label"
    :placeholder="field.placeholder" @update:model-value="value = $event" />
  <el-input-number v-else-if="field.type === 'number'" :controls="false" :aria-label="label || field.label"
    :placeholder="field.placeholder || '请输入数值'" style="width:100%" :model-value="value as number"
    @update:model-value="value = $event" />
  <el-input v-else v-model="value" :aria-label="label || field.label" clearable :placeholder="field.placeholder || '请输入'" />
</template>
