<script setup lang="ts">
export interface YsKvItem {
  label: string
  value?: string | number | null
  span?: 'full'
  tone?: 'default' | 'primary' | 'success' | 'warn' | 'danger'
  mono?: boolean
  emptyText?: string
}

defineProps<{
  items: YsKvItem[]
}>()

function isEmpty(val: string | number | null | undefined): boolean {
  return val === null || val === undefined || val === ''
}
</script>

<template>
  <div class="ys-kv-grid">
    <div
      v-for="item in items"
      :key="item.label"
      class="ys-kv-item"
      :class="{ 'span-full': item.span === 'full' }"
    >
      <div class="ys-kv-label">{{ item.label }}</div>
      <div
        class="ys-kv-val"
        :class="[
          item.tone && item.tone !== 'default' ? `tone-${item.tone}` : '',
          { mono: item.mono, muted: isEmpty(item.value) },
        ]"
      >
        {{ isEmpty(item.value) ? (item.emptyText || '-') : item.value }}
      </div>
    </div>
  </div>
</template>
