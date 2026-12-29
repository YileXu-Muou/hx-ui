<script setup lang="ts">
import HxEmpty from './HxEmpty.vue'
withDefaults(defineProps<{
  message: string
  variant?: 'error'|'offline'|'forbidden'
  panel?: boolean
  loading?: boolean
  retryText?: string
  hideRetry?: boolean
  hint?: string
}>(),{variant:'error',retryText:'重新加载'})
defineEmits<{retry:[]}>()
</script>
<template>
  <template v-if="message">
    <HxEmpty v-if="panel" :variant="variant" :description="message" :hint="hint" role="alert"
      :action="hideRetry ? undefined : retryText" :loading="loading" data-testid="list-load-error"
      @action="$emit('retry')"><template v-if="$slots.default" #default><slot /></template></HxEmpty>
    <el-alert v-else type="error" show-icon :closable="false" data-testid="list-load-error">
      <template #title>
        {{ message }}
        <slot><el-button v-if="!hideRetry" link type="primary" :loading="loading" @click="$emit('retry')">{{ retryText }}</el-button></slot>
      </template>
      <template v-if="hint" #default>{{ hint }}</template>
    </el-alert>
  </template>
</template>
