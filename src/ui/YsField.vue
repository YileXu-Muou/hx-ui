<script setup lang="ts">
import { provide, toRef } from 'vue'

const props = withDefaults(defineProps<{
  label: string
  required?: boolean
  hint?: string
  span?: 1 | 2 | 3 | 'full'
}>(), {
  required: false,
  hint: '',
  span: 1,
})
provide('ys-field-label', toRef(props, 'label'))
</script>

<template>
  <div
    class="ys-field"
    :class="{
      'span-2': span === 2,
      'span-3': span === 3,
      'span-full': span === 'full',
    }"
  >
    <div class="ys-field-label">
      <span>{{ label }}</span>
      <span v-if="required" class="ys-field-req" aria-hidden="true">*</span>
    </div>
    <slot />
    <div v-if="hint" class="ys-field-hint">{{ hint }}</div>
  </div>
</template>
