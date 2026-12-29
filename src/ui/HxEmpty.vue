<script setup lang="ts">
import { computed } from 'vue'
import { Inbox, SearchX, LockKeyhole, WifiOff, CircleAlert } from '@lucide/vue'

const states={
  empty:{icon:Inbox,text:'暂无数据'},
  search:{icon:SearchX,text:'没有匹配的结果'},
  forbidden:{icon:LockKeyhole,text:'暂无访问权限'},
  offline:{icon:WifiOff,text:'网络连接异常'},
  error:{icon:CircleAlert,text:'加载失败'},
}
const props=defineProps<{
  variant?: keyof typeof states
  description?: string
  hint?: string
  action?: string
  loading?: boolean
  compact?: boolean
}>()
defineEmits<{action:[]}>()
const state=computed(()=>states[props.variant ?? 'empty'])
</script>
<template>
  <el-empty :image-size="compact ? 44 : 72" class="hx-empty" :class="{'is-compact':compact}">
    <template v-if="variant || $slots.image" #image>
      <slot name="image"><component :is="state.icon" :size="compact?32:48" :stroke-width="1.5" aria-hidden="true"/></slot>
    </template>
    <template #description>
      <p>{{ description || state.text }}</p>
      <small v-if="hint">{{ hint }}</small>
    </template>
    <slot><el-button v-if="action" type="primary" plain :loading="loading" @click="$emit('action')">{{ action }}</el-button></slot>
  </el-empty>
</template>
