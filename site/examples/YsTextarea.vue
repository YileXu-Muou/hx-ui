<script setup lang="ts">
import { ref } from 'vue'
import { YsTextarea } from '@hx/ui'
const text = ref('交付前请确认收货地址。')
</script>

<template>
  <YsTextarea v-model="text" aria-label="备注" placeholder="请输入备注" :maxlength="200" />
</template>
