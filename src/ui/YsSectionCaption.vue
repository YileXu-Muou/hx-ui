<script setup lang="ts">
import YsMenuIcon from './YsMenuIcon.vue'
import type { MenuIconName } from './menuIcons'

defineProps<{ title: string; subtitle?: string; icon?: MenuIconName }>()
</script>

<template>
  <span class="ys-section-caption">
    <YsMenuIcon v-if="title" :title="title" :name="icon" :size="17" />
    <slot>{{ title }}</slot>
    <span v-if="subtitle" class="ys-section-sub">{{ subtitle }}</span>
  </span>
</template>
