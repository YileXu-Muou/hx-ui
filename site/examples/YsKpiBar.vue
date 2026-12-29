<script setup lang="ts">
import { YsKpiBar } from '@hx/ui'

</script>

<template>
  <YsKpiBar :items="[
    { label:'订单数', value:128, tone:'blue' },
    { label:'已交付', value:96, tone:'ok' },
    { label:'待处理', value:32 }
  ]" />
</template>
