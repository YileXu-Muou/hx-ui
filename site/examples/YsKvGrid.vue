<script setup lang="ts">
import { YsKvGrid } from '@hx/ui'

</script>

<template>
  <YsKvGrid :items="[
    { label:'本月订单', value:128 },
    { label:'异常订单', value:0, tone:'success' }
  ]" />
</template>
