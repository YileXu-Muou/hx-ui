<script setup lang="ts">
import { computed } from 'vue'
import { iconCatalog, type HxIconName } from './iconCatalog'

const props = withDefaults(defineProps<{
  name: HxIconName
  size?: number | string
  strokeWidth?: number
  label?: string
  color?: string
  spin?: boolean
}>(), { size: 18, strokeWidth: 1.75, color: 'currentColor' })
const tones = {
  primary:'var(--blue)', success:'var(--green)', warning:'var(--orange)',
  danger:'var(--red)', muted:'var(--t3)',
}
const tone = computed(()=>Object.hasOwn(tones,props.color) ? tones[props.color as keyof typeof tones] : props.color)
const item = computed(()=>Object.hasOwn(iconCatalog,props.name) ? iconCatalog[props.name] : iconCatalog.help)
</script>

<template>
  <component :is="item.icon" :size="size" :stroke-width="strokeWidth" :color="tone"
    class="hx-icon" :class="{'hx-icon-spin':spin}" :data-icon="name"
    :role="label ? 'img' : undefined" :aria-label="label" :aria-hidden="label ? undefined : 'true'" />
</template>
