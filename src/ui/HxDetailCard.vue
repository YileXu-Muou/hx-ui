<script setup lang="ts">
import type { MenuIconName } from './menuIcons'
import HxSectionCaption from './HxSectionCaption.vue'

withDefaults(defineProps<{
  title?: string
  icon?: MenuIconName
  subtitle?: string
}>(), {
  title: '',
  subtitle: '',
})
</script>

<template>
  <section class="hx-dp-card">
    <div v-if="title || $slots.extra" class="hx-dp-card-head">
      <HxSectionCaption :title="title" :subtitle="subtitle" :icon="icon" />
      <slot name="extra" />
    </div>
    <slot />
  </section>
</template>
