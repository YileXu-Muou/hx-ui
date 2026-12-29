<script setup lang="ts">
import { HxMenuIcon } from '@hx/ui'

</script>

<template>
  <div style="display:flex;gap:18px;color:var(--blue)">
    <HxMenuIcon v-for="icon in ['project','calendar','invoice','report','system']"
      :key="icon" :name="icon" :size="24" />
  </div>
</template>
