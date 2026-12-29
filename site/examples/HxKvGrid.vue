<script setup lang="ts">
import { HxKvGrid } from '@hx/ui'

</script>

<template>
  <HxKvGrid :items="[
    { label:'本月订单', value:128 },
    { label:'异常订单', value:0, tone:'success' }
  ]" />
</template>
