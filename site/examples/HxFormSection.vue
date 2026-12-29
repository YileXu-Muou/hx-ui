<script setup lang="ts">
import { ref } from 'vue'
import { HxFormSection, HxField, HxInput, HxDatePicker } from '@hx/ui'
const folded = ref(false), name = ref('春季订货会')
const date = ref('2026-03-10')
</script>

<template>
  <HxFormSection title="基本信息" icon="project" collapsible :collapsed="folded"
    :summary="name" @toggle="folded = !folded">
    <HxField label="项目名称"><HxInput v-model="name" /></HxField>
    <HxField label="交付日期"><HxDatePicker v-model="date" /></HxField>
  </HxFormSection>
</template>
