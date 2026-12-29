<script setup lang="ts">
import { ref } from 'vue'
import { YsFormSection, YsField, YsInput, YsDatePicker } from '@hx/ui'
const folded = ref(false), name = ref('春季订货会')
const date = ref('2026-03-10')
</script>

<template>
  <YsFormSection title="基本信息" icon="project" collapsible :collapsed="folded"
    :summary="name" @toggle="folded = !folded">
    <YsField label="项目名称"><YsInput v-model="name" /></YsField>
    <YsField label="交付日期"><YsDatePicker v-model="date" /></YsField>
  </YsFormSection>
</template>
