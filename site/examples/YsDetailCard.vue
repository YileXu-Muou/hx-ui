<script setup lang="ts">
import { YsDetailCard, YsKvGrid } from '@hx/ui'

</script>

<template>
  <YsDetailCard title="结算信息" icon="finance">
    <YsKvGrid :items="[
      { label:'应收金额', value:'¥ 12,800.00', tone:'primary' },
      { label:'付款方式', value:'银行转账' }
    ]" />
  </YsDetailCard>
</template>
