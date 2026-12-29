<script setup lang="ts">
import { computed } from 'vue'

export interface HxActionItem {
  label: string
  tone?: 'primary' | 'success' | 'warn' | 'danger' | 'muted'
  show?: boolean
  disabled?: boolean
  testId?: string
  onClick: () => void
}

const props = defineProps<{
  actions: HxActionItem[]
}>()

const visibleActions = computed(() => props.actions.filter((a) => a.show !== false))
</script>

<template>
  <div class="hx-row-actions">
    <button
      v-for="a in visibleActions"
      :key="a.label"
      type="button"
      class="hx-op-btn"
      :class="a.tone || 'primary'"
      :disabled="a.disabled"
      :data-testid="a.testId || undefined"
      @click="a.onClick()"
    >
      {{ a.label }}
    </button>
  </div>
</template>
