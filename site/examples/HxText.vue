<script setup lang="ts">
import { HxText, fmtMoney, fmtNumber, fmtPercent } from '@hx/ui'
</script>
<template>
  <div style="display:grid;gap:12px;max-width:340px">
    <HxText value="HX-2026-381628" monospace copyable :mask="v=>v.slice(0,3)+'••••'+v.slice(-4)" />
    <HxText value="条目附有详细的规格说明。屏幕空间不足时会截断长文本，展开后可查看和复制完整说明。" expandable copyable />
    <HxText :value="0" />
    <span>{{ fmtNumber('9007199254740993.1234',{precision:4}) }} · {{ fmtPercent('0.125') }}</span>
    <span>{{ fmtMoney('1290.50',{currency:'USD',locale:'en-US'}) }} · {{ fmtMoney(null) }}</span>
  </div>
</template>
