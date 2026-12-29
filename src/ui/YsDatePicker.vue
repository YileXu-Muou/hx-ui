<script setup lang="ts">
import { computed } from 'vue'

defineOptions({ inheritAttrs: true })

const props = withDefaults(defineProps<{
  modelValue: string | [string, string] | null | undefined
  mode?: 'date' | 'month' | 'daterange' | 'datetime'
  placeholder?: string
  startPlaceholder?: string
  endPlaceholder?: string
  editable?: boolean
  clearable?: boolean
  disabled?: boolean
  size?: 'default' | 'small'
  width?: string
}>(), {
  mode: 'date',
  placeholder: '',
  startPlaceholder: '开始日期',
  endPlaceholder: '结束日期',
  editable: false,
  clearable: true,
  disabled: false,
  size: 'default',
  width: '100%',
})

const emit = defineEmits<{
  (e: 'update:modelValue', v: any): void
  (e: 'change', v: any): void
}>()

const valueFormat = computed(() => {
  if (props.mode === 'month') return 'YYYY-MM'
  if (props.mode === 'datetime') return 'YYYY-MM-DD HH:mm:ss'
  return 'YYYY-MM-DD'
})

const resolvedPlaceholder = computed(() => {
  if (props.placeholder) return props.placeholder
  if (props.mode === 'month') return '请选择月份'
  if (props.mode === 'datetime') return '请选择日期时间'
  return '请选择日期'
})

function onUpdate(val: any) {
  const normalized = props.mode === 'daterange' ? (val ?? []) : (val ?? '')
  emit('update:modelValue', normalized)
}

function onChange(val: any) {
  const normalized = props.mode === 'daterange' ? (val ?? []) : (val ?? '')
  emit('change', normalized)
}
</script>

<template>
  <el-date-picker
    :model-value="modelValue as any"
    :type="mode"
    :value-format="valueFormat"
    :placeholder="resolvedPlaceholder"
    :start-placeholder="startPlaceholder"
    :end-placeholder="endPlaceholder"
    :clearable="clearable"
    :disabled="disabled"
    :size="size"
    :editable="editable"
    :teleported="true"
    :style="{ width }"
    @update:model-value="onUpdate"
    @change="onChange"
  />
</template>
