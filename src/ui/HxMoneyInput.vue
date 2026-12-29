<script setup lang="ts">
defineOptions({ inheritAttrs: true })

withDefaults(defineProps<{
  modelValue: number | null | undefined
  min?: number
  max?: number
  step?: number
  precision?: number
  placeholder?: string
  prefix?: string
  suffix?: string
  disabled?: boolean
  size?: 'default' | 'small'
  width?: string
}>(), {
  min: 0,
  max: undefined,
  step: 1,
  precision: undefined,
  placeholder: '',
  prefix: '',
  suffix: '',
  disabled: false,
  size: 'default',
  width: '100%',
})

const emit = defineEmits<{
  (e: 'update:modelValue', v: number | undefined): void
  (e: 'change', v: number | undefined): void
}>()
</script>

<template>
  <span
    class="hx-money-wrap"
    :class="{
      'has-prefix': !!prefix,
      'has-suffix': !!suffix,
      'is-small': size === 'small',
    }"
    :style="{ width }"
  >
    <span v-if="prefix" class="hx-money-affix is-prefix" aria-hidden="true">{{ prefix }}</span>
    <el-input-number
      :model-value="modelValue ?? undefined"
      :min="min"
      :max="max"
      :step="step"
      :precision="precision"
      :controls="false"
      :placeholder="placeholder"
      :disabled="disabled"
      :size="size"
      @update:model-value="(v: number | undefined) => emit('update:modelValue', v)"
      @change="(v: number | undefined) => emit('change', v)"
    />
    <span v-if="suffix" class="hx-money-affix is-suffix" aria-hidden="true">{{ suffix }}</span>
  </span>
</template>
