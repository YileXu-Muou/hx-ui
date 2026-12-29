<script setup lang="ts">
export interface HxKvItem {
  label: string
  value?: string | number | null
  span?: 'full'
  tone?: 'default' | 'primary' | 'success' | 'warn' | 'danger'
  mono?: boolean
  emptyText?: string
}

defineProps<{
  items: HxKvItem[]
}>()

function isEmpty(val: string | number | null | undefined): boolean {
  return val === null || val === undefined || val === ''
}
</script>

<template>
  <div class="hx-kv-grid">
    <div
      v-for="item in items"
      :key="item.label"
      class="hx-kv-item"
      :class="{ 'span-full': item.span === 'full' }"
    >
      <div class="hx-kv-label">{{ item.label }}</div>
      <div
        class="hx-kv-val"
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
