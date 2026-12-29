<script setup lang="ts">
import { HxDetailCard, HxKvGrid } from '@hx/ui'

</script>

<template>
  <HxDetailCard title="结算信息" icon="finance">
    <HxKvGrid :items="[
      { label:'应收金额', value:'¥ 12,800.00', tone:'primary' },
      { label:'付款方式', value:'银行转账' }
    ]" />
  </HxDetailCard>
</template>
