<script setup lang="ts">
import HxMenuIcon from './HxMenuIcon.vue'
import type { MenuIconName } from './menuIcons'

defineProps<{ title: string; subtitle?: string; icon?: MenuIconName }>()
</script>

<template>
  <span class="hx-section-caption">
    <HxMenuIcon v-if="title" :title="title" :name="icon" :size="17" />
    <slot>{{ title }}</slot>
    <span v-if="subtitle" class="hx-section-sub">{{ subtitle }}</span>
  </span>
</template>
