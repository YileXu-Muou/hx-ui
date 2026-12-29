<script setup lang="ts">
import { ref } from 'vue'
import { HxSkeleton, HxButton } from '@hx/ui'
const variants=['text','card','table','form','avatar','image'] as const
const labels=['文本','卡片','表格','表单','头像','图片']
const current=ref(1)
</script>
<template>
  <div style="display:flex;gap:10px;flex-wrap:wrap;margin-bottom:20px">
    <HxButton v-for="(label,index) in labels" :key="label" style="margin:0"
      :type="current===index?'primary':'default'" link @click="current=index">{{ label }}</HxButton>
  </div>
  <HxSkeleton :variant="variants[current]" :rows="3"/>
</template>
