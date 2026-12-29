<script setup lang="ts">
import { computed } from 'vue'

export interface HxSelectOption {
  label: string
  value: string | number | boolean
  disabled?: boolean
}

const props = withDefaults(defineProps<{
  modelValue: string | number | boolean | (string | number)[] | null | undefined
  options?: Array<HxSelectOption | string>
  placeholder?: string
  clearable?: boolean
  filterable?: boolean
  multiple?: boolean
  disabled?: boolean
  size?: 'default' | 'small'
  width?: string
  autocomplete?: string
}>(), {
  options: () => [],
  placeholder: '请选择',
  clearable: true,
  filterable: undefined,
  multiple: false,
  disabled: false,
  size: 'default',
  width: '100%',
  autocomplete: 'chrome-off',
})

const emit = defineEmits<{
  (e: 'update:modelValue', v: any): void
  (e: 'change', v: any): void
}>()

const normalizedOptions = computed<HxSelectOption[]>(() =>
  props.options.map((opt) => (typeof opt === 'string' ? { label: opt, value: opt } : opt)),
)

const isFilterable = computed(() =>
  props.filterable !== undefined ? props.filterable : normalizedOptions.value.length >= 6,
)
</script>

<template>
  <el-select
    :model-value="modelValue as any"
    :placeholder="placeholder"
    :clearable="clearable"
    :filterable="isFilterable"
    :multiple="multiple"
    :disabled="disabled"
    :size="size"
    :autocomplete="autocomplete"
    :teleported="true"
    :style="{ width }"
    @update:model-value="(v: any) => emit('update:modelValue', v)"
    @change="(v: any) => emit('change', v)"
  >
    <slot>
      <el-option
        v-for="opt in normalizedOptions"
        :key="String(opt.value)"
        :label="opt.label"
        :value="opt.value"
        :disabled="opt.disabled"
      />
    </slot>
  </el-select>
</template>
