<script setup lang="ts">
import type { MenuIconName } from './menuIcons'
import YsSectionCaption from './YsSectionCaption.vue'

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
  <section class="ys-dp-card">
    <div v-if="title || $slots.extra" class="ys-dp-card-head">
      <YsSectionCaption :title="title" :subtitle="subtitle" :icon="icon" />
      <slot name="extra" />
    </div>
    <slot />
  </section>
</template>
