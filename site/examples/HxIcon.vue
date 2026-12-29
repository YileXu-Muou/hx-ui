<script setup lang="ts">
import { HxIcon, type HxIconName } from '@hx/ui'
import { Calendar } from '@hx/ui/icons'
const icons:HxIconName[]=['search','edit','copy','download','printer','settings']
</script>
<template>
  <div style="display:flex;align-items:center;gap:16px;flex-wrap:wrap">
    <HxIcon v-for="name in icons" :key="name" :name="name" :size="22" />
    <Calendar :size="22" :stroke-width="1.75" />
    <HxIcon name="delete" color="danger" :size="22" label="删除" />
    <HxIcon name="refresh" color="primary" :size="22" spin />
  </div>
</template>
